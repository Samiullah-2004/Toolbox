// The WebGL exploded view in the landing hero (§6.5–6.7): one raw three.js scene, rendered only when
// something moves. This module is the lazy chunk entry: hero-stage.tsx reaches it through a dynamic
// import inside the gate, and nothing else on the site imports "three".
//
// The drawing follows stack/pose.ts exactly, so the CSS stack and this scene overlay each other:
// the stack turns about its pivot (mid-height of the tallest sheet, mid-depth of the stack) by
// rotateX(-12°) rotateY(-34°); the camera sits straight in front of the pivot at the CSS perspective
// distance (stage height × 2.84), and a view offset moves the pivot's image to where the fit puts it.

import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  LineBasicMaterial,
  LineLoop,
  Material,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  SpotLight,
  Texture,
  Vector3,
  WebGLRenderer,
  type WebGLRenderTarget,
} from "three"
import type { CategoryId } from "@/lib/tools"
import { faceSvg, phantomSvg } from "@/components/stack/faces"
import { POSE, SHAPE_SIZE, slabThickness, stackFloorY } from "@/components/stack/pose"
import type { StackSpec } from "@/components/stack/specs"
import { blobCanvas, contactCanvas, faceCanvasSize, fileFaceCanvas, rasterizeSvg, toTexture } from "./face-textures"
import type { FileFacts } from "./file-facts"
import { measureCadence } from "./cadence"
import { FrameGovernor } from "./governor"
import { createLoop, type RenderLoop } from "./loop"
import { bakeStudioEnvironment } from "./studio-environment"
import { applyFlex, createSlabGeometry, setSlabTones, type SlabGeometry } from "./slab-geometry"
import { ease, PROGRAM_SPRING, RELEASE_SPRING, Scalar } from "./tween"
import { fitSpec, fitStack, type CompositionId } from "./stack-fit"

export type EngineMode = "live" | "static" | "poster"
export type EngineTier = "lite" | "full"
export type FallbackReason = "no-context" | "context-lost" | "slow"
export type { CompositionId } from "./stack-fit"

/** A point on the stage as fractions of its box (0,0 top left) */
export interface Anchor {
  x: number
  y: number
}

/** The dimension line of the intro: from the closed stack's front to its back, along the floor */
export interface DimensionLine {
  visible: boolean
  a: Anchor
  b: Anchor
}

/** The person's own file, as the hero hands it to the engine */
export interface EngineFile {
  facts: FileFacts
  /** how many outcome phantoms stand behind it (0–4) */
  phantoms: number
  /** the category whose colour the file's spine takes, or null for none */
  accent: CategoryId | null
}

export interface EngineOptions {
  canvas: HTMLCanvasElement
  /** The element the canvas fills; measured for size, watched for visibility, and the drag surface */
  stage: HTMLElement
  /** Pointer parallax listens here (the hero section); defaults to the stage */
  pointerTarget?: HTMLElement
  spec: StackSpec
  mode: EngineMode
  tier: EngineTier
  composition: CompositionId
  motion: "full" | "calm"
  /** Play the intro once this session if the stage is at least half visible (live, full motion) */
  intro?: boolean
  /** Poster mode: render at this many device pixels per CSS pixel */
  supersample?: number
  /** Only for the poster/measurement harness: accept a software (SwiftShader) context */
  allowSoftware?: boolean
  onReady?: () => void
  onFallback?: (reason: FallbackReason) => void
  /** The leader-dot of every layer on the stage, after each rendered frame that moved them */
  onAnchors?: (anchors: readonly Anchor[]) => void
  /** The explode value while the person drags (0–1, rubber band excluded) */
  onExplode?: (value: number) => void
  /** The first pointer or drag interaction (cancels a pending intro) */
  onInteract?: () => void
  onDimension?: (line: DimensionLine) => void
}

export interface EngineInfo {
  frames: number
  worstMs: number
  p90Ms: number
  calls: number
  triangles: number
  dpr: number
  basic: boolean
}

export interface StackEngine {
  setSpec(spec: StackSpec, how?: "swap" | "instant"): void
  /** Pull this layer (label hover, focus or tap); null returns to the spec's active layer */
  setActive(index: number | null): void
  /** The Layers slider: 0 together … 1 apart */
  setExplode(value: number, how?: "spring" | "instant"): void
  /** A2.1: 0 while the hero fills the view … 1 when it has scrolled out */
  setScrollProgress(progress: number): void
  setPaused(paused: boolean): void
  setMotion(motion: "full" | "calm"): void
  setComposition(composition: CompositionId): void
  openFile(file: EngineFile): Promise<void>
  /** The ghost slot while a file is dragged over the stage */
  setGhost(on: boolean): void
  playIntro(): void
  wake(): void
  /** Renders the current state now and returns the anchors (poster harness) */
  capture(): Anchor[]
  readonly info: EngineInfo
  dispose(): void
}

const INTRO_KEY = "toolbox-stack-intro"
const DEG = Math.PI / 180
/** Vertical field of view that matches CSS perspective = stage height × 2.84 */
const FOV = (2 * Math.atan(1 / (2 * POSE.cssPerspectiveFactor))) / DEG
/** How far the sheets float above the shadow plane, in units */
const FLOAT = 0.15
const OUTLINE = 0x0e0e0d
/** The active outline is a thin frame of this width (units), so it reads at any pixel ratio */
const FRAME_W = 0.018
const SPINE_W = 0.025
const PAPER_SIDE = 0xe7e4db
/** The CAD layer colours (globals.css --fill-*), used when the page has no stylesheet (harness) */
const FILL: Record<CategoryId, string> = {
  pdf: "#f47c6e",
  video: "#71a7ef",
  audio: "#6bc987",
  image: "#eec55e",
  speech: "#e67fc2",
  utility: "#6bc8d3",
}
/**
 * Light levels. The spec's 1.4 / 0.35 were written for the pre-r155 (non-physical) light units; in
 * r187's physical units a Lambert surface returns albedo × intensity × cos / π, so the same look needs
 * about π× more. Tuned by eye in the harness against the calm poster brief.
 */
const LIGHT = { key: 4.2, cone: 0.9, fill: 0.9, rim: 1.6, env: 0.6, keyDistance: 1.1, tx: -1.1, ty: 0.9, tz: 1.8, kx: -4, ky: 5, kz: 7, ...((globalThis as unknown as { __tune?: object }).__tune ?? {}) }
const PHANTOM_STROKE = "#858580" // --hero-leader

// Rest pose of the key light around the stack centre: further left and lower than the spec's (-3, 5, 4),
// so it grazes the paper and its broad highlight lands on the front sheets, not the back ones
const KEY_POS = [LIGHT.kx, LIGHT.ky, LIGHT.kz] as const
const KEY_RADIUS = Math.hypot(...KEY_POS)
const KEY_AZ = Math.atan2(KEY_POS[0], KEY_POS[2])
const KEY_EL = Math.atan2(KEY_POS[1], Math.hypot(KEY_POS[0], KEY_POS[2]))

// Scratch objects: the frame loop allocates nothing
const _v = new Vector3()
const _w = new Vector3()

interface LayerView {
  group: Group
  w: number
  h: number
  t: number
  phantom: boolean
  /** thickness of the sheets in front of this one */
  behind: number
  slab: SlabGeometry | null
  mesh: Mesh | null
  faceStd: MeshStandardMaterial | null
  sideStd: MeshStandardMaterial | null
  faceBasic: MeshBasicMaterial | null
  sideBasic: MeshBasicMaterial | null
  outline: LineLoop | null
  outlineMat: LineBasicMaterial | null
  frame: Mesh | null
  spine: Mesh | null
  accentMat: MeshBasicMaterial | null
  phantomMesh: Mesh | null
  phantomMat: MeshBasicMaterial | null
  contact: Mesh
  contactMat: MeshBasicMaterial
  anchor: Object3D
  e: Scalar
  pull: Scalar
  hi: Scalar
  dim: Scalar
  /** 0 hidden … 1 shown (fades for your-file mode) */
  fade: Scalar
  /** 1 at the file's entry position … 0 in its slot */
  slide: Scalar
  flex: number
  lastE: number
  textures: Texture[]
}

interface Prepared {
  spec: StackSpec | null
  file: EngineFile | null
  faces: (HTMLCanvasElement | null)[]
  phantoms: (HTMLCanvasElement | null)[]
}

function cssColor(el: Element, name: string, fallback: string) {
  const v = getComputedStyle(el).getPropertyValue(name).trim()
  return v || fallback
}

/** A flat rectangular frame (outer minus inner rectangle) in the xy plane */
function frameGeometry(w: number, h: number, width: number) {
  const x0 = -w / 2
  const x1 = w / 2
  const y0 = -h / 2
  const y1 = h / 2
  const ix0 = x0 + width
  const ix1 = x1 - width
  const iy0 = y0 + width
  const iy1 = y1 - width
  // prettier-ignore
  const p = new Float32Array([x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y1, 0, ix0, iy0, 0, ix1, iy0, 0, ix1, iy1, 0, ix0, iy1, 0])
  // prettier-ignore
  const idx = [0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7]
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(p, 3))
  g.setIndex(idx)
  return g
}

function setFade(m: Material | null, fade: number) {
  if (!m) return
  const transparent = fade < 0.999
  if (m.transparent !== transparent) {
    m.transparent = transparent
    m.needsUpdate = true
  }
  m.opacity = fade
}

function outlineGeometry(w: number, h: number) {
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array([-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0]), 3))
  return g
}

export async function mountStackEngine(options: EngineOptions): Promise<StackEngine | null> {
  const { canvas, stage, mode, tier } = options
  const poster = mode === "poster"
  let motion = options.motion
  let composition = options.composition
  let disposed = false
  let lost = false

  let renderer: WebGLRenderer
  try {
    renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
      stencil: false,
      depth: true,
      powerPreference: "default",
      failIfMajorPerformanceCaveat: !options.allowSoftware,
      preserveDrawingBuffer: poster,
    })
    if (!renderer.getContext()) throw new Error("no context")
  } catch {
    options.onFallback?.("no-context")
    return null
  }
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = 1
  renderer.info.autoReset = true

  const dprCap = poster ? (options.supersample ?? 2) : tier === "lite" ? 1.25 : 2
  let dpr = poster ? dprCap : Math.min(dprCap, window.devicePixelRatio || 1)
  renderer.setPixelRatio(dpr)
  const faceLong = tier === "lite" ? 512 : 1024
  const anisotropy = tier === "lite" ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy())
  const pointerOn = () => !poster && mode === "live" && tier === "full" && motion === "full" && matchMedia("(pointer: fine)").matches
  const dragOn = () => !poster && mode === "live" && motion === "full"
  const flexOn = tier === "full" && !poster

  // ---- scene ----------------------------------------------------------------------------------
  const scene = new Scene()
  let envTarget: WebGLRenderTarget | null = bakeStudioEnvironment(renderer, tier === "lite" ? 64 : 128)
  scene.environment = envTarget.texture

  // The key is a wide, soft-edged spot rather than a parallel light, so it lays a pool across the
  // stack: brightest on the front sheet's upper left, falling off toward the back and the floor.
  const key = new SpotLight(0xfff4e8, LIGHT.key, 0, LIGHT.cone, 1, 0)
  scene.add(key)
  // aimed at the front sheets' upper half, so the back of the stack falls a stop darker
  key.target.position.set(LIGHT.tx, LIGHT.ty, LIGHT.tz)
  scene.add(key.target)
  const fill = new HemisphereLight(0xf2f2ef, 0x1a1a18, LIGHT.fill)
  scene.add(fill)
  // a cool rim from behind on the right: it picks out the top and right edges of the back sheets
  const rim = new DirectionalLight(0xdce6ff, LIGHT.rim)
  rim.position.set(6, 4, -5)
  scene.add(rim)

  const camera = new PerspectiveCamera(FOV, 1.5, 0.5, 60)
  camera.position.set(0, 0, 20)

  const stack = new Group()
  scene.add(stack)

  const blobTex = toTexture(blobCanvas(), 1, false)
  const contactTex = toTexture(contactCanvas(), 1, false)
  const flat = new PlaneGeometry(1, 1)
  const floorMat = new MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 1, color: 0x000000 })
  const floor = new Mesh(flat, floorMat)
  floor.rotation.x = -Math.PI / 2
  floor.renderOrder = -2
  stack.add(floor)

  // ---- state ----------------------------------------------------------------------------------
  let spec: StackSpec | null = options.spec
  let file: EngineFile | null = null
  let layers: LayerView[] = []
  let floorY = 0
  let accentHex = FILL.pdf
  let baseActive = options.spec.active
  let fit = fitSpec(options.spec, composition)
  let basic = false
  let token = 0

  const yaw = new Scalar(0)
  const pitch = new Scalar(0)
  const lightAz = new Scalar(0)
  const lightEl = new Scalar(0)
  const pass = new Scalar(0)
  const scroll = new Scalar(0)
  const ghost = new Scalar(0)
  const globals = [yaw, pitch, lightAz, lightEl, pass, scroll, ghost]

  // A small timeline for the intro: callbacks at times on the frame clock (paused with the loop)
  let timeline: { at: number; run: () => void }[] = []
  let timelineAt = 0
  let timelineNext = 0

  let stageW = 1
  let stageH = 1
  const anchors: Anchor[] = []
  const lastAnchors: Anchor[] = []
  let anchorsDirty = true
  let frames = 0
  let explodeOut = -1

  const textures = new Set<Texture>()
  const track = (t: Texture) => {
    textures.add(t)
    return t
  }
  const freeTexture = (t: Texture) => {
    t.dispose()
    textures.delete(t)
  }

  // ---- layers ---------------------------------------------------------------------------------
  function buildLayer(i: number, opts: { w: number; h: number; t: number; phantom: boolean; behind: number; face: HTMLCanvasElement | null; phantomFace: HTMLCanvasElement | null }): LayerView {
    const group = new Group()
    const view: LayerView = {
      group,
      w: opts.w,
      h: opts.h,
      t: opts.t,
      phantom: opts.phantom,
      behind: opts.behind,
      slab: null,
      mesh: null,
      faceStd: null,
      sideStd: null,
      faceBasic: null,
      sideBasic: null,
      outline: null,
      outlineMat: null,
      frame: null,
      spine: null,
      accentMat: null,
      phantomMesh: null,
      phantomMat: null,
      contact: null as unknown as Mesh,
      contactMat: new MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, color: 0x000000, opacity: 0.35 }),
      anchor: new Object3D(),
      e: new Scalar(1),
      pull: new Scalar(0),
      hi: new Scalar(0),
      dim: new Scalar(1),
      fade: new Scalar(1),
      slide: new Scalar(0),
      flex: 0,
      lastE: 1,
      textures: [],
    }
    if (!opts.phantom) {
      const slab = createSlabGeometry(opts.w, opts.h, Math.max(opts.t, 0.004))
      setSlabTones(slab, basic)
      const map = opts.face ? track(toTexture(opts.face, anisotropy)) : null
      if (map) view.textures.push(map)
      view.faceStd = new MeshStandardMaterial({ map, roughness: 0.92, metalness: 0, envMapIntensity: LIGHT.env })
      view.sideStd = new MeshStandardMaterial({ color: PAPER_SIDE, roughness: 0.8, metalness: 0, vertexColors: true, envMapIntensity: LIGHT.env })
      view.slab = slab
      view.mesh = new Mesh(slab.geometry, basic ? basicMaterials(view) : [view.sideStd, view.faceStd])
      group.add(view.mesh)

      view.outlineMat = new LineBasicMaterial({ color: OUTLINE, transparent: true, opacity: 0.35 })
      view.outline = new LineLoop(outlineGeometry(opts.w, opts.h), view.outlineMat)
      view.outline.position.z = opts.t / 2 + 0.001
      group.add(view.outline)

      view.accentMat = new MeshBasicMaterial({ color: new Color(accentHex), toneMapped: false, transparent: true, opacity: 0 })
      view.frame = new Mesh(frameGeometry(opts.w, opts.h, FRAME_W), view.accentMat)
      view.frame.position.z = opts.t / 2 + 0.002
      view.frame.visible = false
      group.add(view.frame)
      const spineGeo = createSlabGeometry(SPINE_W, opts.h, opts.t + 0.004).geometry
      spineGeo.clearGroups()
      view.spine = new Mesh(spineGeo, view.accentMat)
      view.spine.position.x = opts.w / 2 + SPINE_W / 2 - 0.004
      view.spine.visible = false
      group.add(view.spine)
    } else if (opts.phantomFace) {
      const map = track(toTexture(opts.phantomFace, anisotropy))
      view.textures.push(map)
      view.phantomMat = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })
      view.phantomMesh = new Mesh(flat, view.phantomMat)
      view.phantomMesh.scale.set(opts.w, opts.h, 1)
      view.phantomMesh.renderOrder = 1
      group.add(view.phantomMesh)
    }
    view.contact = new Mesh(flat, view.contactMat)
    view.contact.rotation.x = -Math.PI / 2
    view.contact.renderOrder = -1
    view.contact.visible = !opts.phantom
    stack.add(view.contact)

    view.anchor.position.set(opts.w / 2 - 0.12, opts.h / 2 - 0.3, opts.t / 2 + 0.001)
    group.add(view.anchor)
    group.userData.index = i
    stack.add(group)
    return view
  }

  function basicMaterials(view: LayerView): Material[] {
    if (!view.faceBasic) view.faceBasic = new MeshBasicMaterial({ map: view.faceStd?.map ?? null, toneMapped: false })
    if (!view.sideBasic) view.sideBasic = new MeshBasicMaterial({ color: PAPER_SIDE, vertexColors: true, toneMapped: false })
    return [view.sideBasic, view.faceBasic]
  }

  function disposeLayer(view: LayerView) {
    stack.remove(view.group)
    stack.remove(view.contact)
    view.group.traverse((o) => {
      if (o instanceof Mesh || o instanceof LineLoop) {
        if (o.geometry !== flat) o.geometry.dispose()
      }
    })
    for (const m of [view.faceStd, view.sideStd, view.faceBasic, view.sideBasic, view.outlineMat, view.accentMat, view.phantomMat, view.contactMat]) m?.dispose()
    for (const t of view.textures) freeTexture(t)
  }

  function clearLayers() {
    for (const l of layers) disposeLayer(l)
    layers = []
  }

  /** Rasterises everything a spec or file needs before the swap, so the swap is one frame */
  async function prepare(next: StackSpec | null, nextFile: EngineFile | null): Promise<Prepared> {
    const out: Prepared = { spec: next, file: nextFile, faces: [], phantoms: [] }
    // before the first layout the stage has no size yet; never let that shrink the line art
    const scale = Math.max(pxPerUnit(), 60)
    if (next) {
      await Promise.all(
        next.layers.map(async (l, i) => {
          const { w, h } = SHAPE_SIZE[l.shape]
          if (l.phantom) {
            const outline = await phantomCanvasFor(w, h, scale)
            out.phantoms[i] = outline
            out.faces[i] = null
            if (i === next.active) {
              // the sheet the tool will make: its art shows, a little see-through, inside the outline
              const art = await rasterizeSvg(faceSvg(l.face, "paper-dark", outline.width, outline.height), outline.width, outline.height)
              const ctx = outline.getContext("2d")!
              ctx.globalCompositeOperation = "destination-over"
              ctx.globalAlpha = 0.86
              ctx.drawImage(art, 0, 0)
            }
          } else {
            const size = faceCanvasSize(w, h, faceLong)
            out.faces[i] = await rasterizeSvg(faceSvg(l.face, "paper-dark", size.width, size.height), size.width, size.height)
            out.phantoms[i] = null
          }
        })
      )
    } else if (nextFile) {
      const f = nextFile.facts
      const size = faceCanvasSize(f.faceW, f.faceH, faceLong)
      out.faces[0] = await fileFaceCanvas({
        w: f.faceW,
        h: f.faceH,
        longSide: faceLong,
        thumbnail: f.thumbnail,
        backgroundSvg: f.thumbnail ? null : faceSvg("file-type", "paper-dark", size.width, size.height),
        extension: f.typeLabel,
        name: f.name,
      })
      for (let i = 1; i <= nextFile.phantoms; i++) out.phantoms[i] = await phantomCanvasFor(f.faceW, f.faceH, scale)
    }
    return out
  }

  /** The phantom outline drawn at about its on-screen size, so the dash pattern keeps its print size */
  async function phantomCanvasFor(w: number, h: number, scale: number) {
    const k = Math.min(1, faceLong / (Math.max(w, h) * scale))
    const width = Math.max(8, Math.round(w * scale * k))
    const height = Math.max(8, Math.round(h * scale * k))
    return rasterizeSvg(phantomSvg(width, height, PHANTOM_STROKE, 1.5 * Math.max(1, dpr * k)), width, height)
  }

  function install(p: Prepared) {
    clearLayers()
    spec = p.spec
    file = p.file
    if (p.spec) {
      const s = p.spec
      accentHex = cssColor(stage, `--fill-${s.id}`, FILL[s.id as CategoryId] ?? FILL.pdf)
      baseActive = s.active
      let behind = 0
      layers = s.layers.map((l, i) => {
        const { w, h } = SHAPE_SIZE[l.shape]
        const t = l.phantom ? 0 : slabThickness(l.share)
        const view = buildLayer(i, { w, h, t, phantom: !!l.phantom, behind, face: p.faces[i], phantomFace: p.phantoms[i] })
        behind += t
        return view
      })
      floorY = stackFloorY(s.layers.map((l) => ({ shape: l.shape, t: 0 })))
      fit = fitSpec(s, composition)
    } else if (p.file) {
      const f = p.file
      accentHex = f.accent ? cssColor(stage, `--fill-${f.accent}`, FILL[f.accent]) : FILL.pdf
      baseActive = 0
      const t = slabThickness(1)
      layers = [buildLayer(0, { w: f.facts.faceW, h: f.facts.faceH, t, phantom: false, behind: 0, face: p.faces[0], phantomFace: null })]
      for (let i = 1; i <= f.phantoms; i++) {
        layers.push(buildLayer(i, { w: f.facts.faceW, h: f.facts.faceH, t: 0, phantom: true, behind: t, face: null, phantomFace: p.phantoms[i] }))
      }
      floorY = f.facts.faceH / 2
      fit = fitStack(layers.map((l) => ({ shape: f.facts.shape, t: l.t, w: l.w, h: l.h })), composition)
    }
    for (const l of layers) l.accentMat?.color.set(accentHex)
    applyBasic()
    resize()
    anchorsDirty = true
  }

  /** Final resting values of the current drawing (no motion) */
  function restState(active: number, accent = true) {
    layers.forEach((l, i) => {
      l.e.snap(1)
      l.pull.snap(i === active && !file ? 1 : 0)
      l.hi.snap(i === active && accent && !(file && !file.accent) ? 1 : 0)
      l.dim.snap(1)
      l.fade.snap(1)
      l.slide.snap(0)
    })
  }

  // ---- geometry per frame ---------------------------------------------------------------------
  function pxPerUnit() {
    return Math.min((fit.perCqw * stageW) / 100, (fit.perCqh * stageH) / 100)
  }

  function resize() {
    // layout size, not the transformed box: the CSS stack's container units see the same numbers
    stageW = Math.max(1, stage.clientWidth)
    stageH = Math.max(1, stage.clientHeight)
    renderer.setSize(stageW, stageH, false)
    placeCamera()
    anchorsDirty = true
  }

  function placeCamera() {
    const s = pxPerUnit()
    const dolly = 1 + 0.06 * scroll.value
    const distance = ((POSE.cssPerspectiveFactor * stageH) / s) * dolly
    camera.position.set(0, 0, distance)
    camera.near = Math.max(0.5, distance - 25)
    camera.far = distance + 25
    camera.aspect = stageW / stageH
    // The pivot's image sits at the fit's place; the projection is centred on the pivot
    const px = (fit.cx - (fit.ox * s) / stageW) * stageW
    const py = (fit.cy - (fit.oy * s) / stageH) * stageH
    camera.setViewOffset(stageW, stageH, stageW / 2 - px, stageH / 2 - py, stageW, stageH)
    camera.updateProjectionMatrix()
  }

  function layout(dtMs: number) {
    const n = layers.length
    if (n === 0) return
    const scrollScale = 1 - 0.28 * scroll.value
    let sumE = 0
    for (const l of layers) sumE += l.e.value
    const eMean = (sumE / n) * scrollScale
    const last = layers[n - 1]
    const depth = last.behind + (n - 1) * POSE.gap * eMean + last.t
    const zBase = depth / 2
    const g = ghost.value * POSE.gap

    let maxW = 0
    for (let i = 0; i < n; i++) {
      const l = layers[i]
      const e = l.e.value * scrollScale
      const zFront = zBase - l.behind - i * POSE.gap * e - g
      const lift = l.pull.value * POSE.pull * l.h
      // pose y is down: the sheet's centre is floorY − h/2 − lift
      const cy = -(floorY - l.h / 2 - lift)
      const slide = l.slide.value
      l.group.position.set(0, cy + slide * 0.4 * l.h, zFront - l.t / 2 + slide * 3)
      if (l.w > maxW) maxW = l.w

      // paper flex: a little bend while the sheet travels (full tier)
      if (flexOn && l.slab && !basic && dtMs > 0) {
        const speed = Math.abs(l.e.value - l.lastE) / (dtMs / 1000)
        const target = MathUtils.clamp(speed * 0.04, 0, 0.08)
        l.flex = MathUtils.damp(l.flex, target, 10, dtMs / 1000)
        if (l.flex < 1e-4) l.flex = 0
        applyFlex(l.slab, l.flex)
      }
      l.lastE = l.e.value

      // materials: fade (your-file mode), dimming, the accent
      const fade = l.fade.value
      const dim = l.dim.value
      if (l.faceStd) {
        l.faceStd.color.setScalar(dim)
        l.sideStd!.color.setHex(PAPER_SIDE).multiplyScalar(dim)
        if (l.faceBasic) l.faceBasic.color.setScalar(dim)
        setFade(l.faceStd, fade)
        setFade(l.sideStd, fade)
        setFade(l.faceBasic, fade)
        setFade(l.sideBasic, fade)
        l.outlineMat!.opacity = 0.35 * fade * (1 - l.hi.value)
        l.outline!.visible = l.outlineMat!.opacity > 0.002
        const hi = l.hi.value * fade
        l.accentMat!.opacity = hi
        l.frame!.visible = hi > 0.002
        l.spine!.visible = hi > 0.002
      }
      if (l.phantomMat) l.phantomMat.opacity = fade * dim

      // contact shadow on the floor under the sheet; lighter and softer when it is pulled up
      const pull = l.pull.value
      l.contact.position.set(0, -(floorY + FLOAT) + 0.001 * (i + 1), zFront - l.t / 2 + slide * 3)
      l.contact.scale.set(l.w * 1.1 * (1 + 0.15 * pull), (l.t * 6 + 0.25) * (1 + 0.8 * pull), 1)
      l.contactMat.opacity = 0.35 * (1 - 0.5 * pull) * fade * (1 - slide)
    }
    floor.position.set(0, -(floorY + FLOAT), zBase - depth / 2 - g / 2)
    floor.scale.set(maxW * 1.3 + 0.6, (depth + g) * 1.3 + 1.2, 1)

    // the stack's turn: the pose, plus pointer parallax and the scroll story
    stack.rotation.set((POSE.elevDeg + pitch.value) * DEG, POSE.rotYDeg * DEG + (yaw.value - 10 * scroll.value) * DEG, 0, "XYZ")

    // the key light orbits the stack centre
    const az = KEY_AZ + (lightAz.value + pass.value) * DEG
    const el = KEY_EL + lightEl.value * DEG
    const r = KEY_RADIUS * LIGHT.keyDistance
    key.position.set(r * Math.cos(el) * Math.sin(az), r * Math.sin(el), r * Math.cos(el) * Math.cos(az))
  }

  function projectAnchors() {
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    let changed = anchors.length !== layers.length
    for (let i = 0; i < layers.length; i++) {
      layers[i].anchor.getWorldPosition(_v)
      _v.project(camera)
      const x = (_v.x + 1) / 2
      const y = (1 - _v.y) / 2
      if (!anchors[i]) anchors[i] = { x, y }
      if (!lastAnchors[i]) lastAnchors[i] = { x: -1, y: -1 }
      anchors[i].x = x
      anchors[i].y = y
      if (Math.abs((lastAnchors[i].x - x) * stageW) > 0.25 || Math.abs((lastAnchors[i].y - y) * stageH) > 0.25) changed = true
    }
    anchors.length = layers.length
    if (changed || anchorsDirty) {
      for (let i = 0; i < anchors.length; i++) {
        lastAnchors[i].x = anchors[i].x
        lastAnchors[i].y = anchors[i].y
      }
      anchorsDirty = false
      options.onAnchors?.(anchors)
    }
  }

  function render() {
    if (disposed || lost) return
    renderer.render(scene, camera)
    frames++
    projectAnchors()
  }

  // ---- loop -----------------------------------------------------------------------------------
  function frame(dtMs: number) {
    if (disposed || lost) return 0
    let delta = 0
    if (timeline.length) {
      timelineAt += dtMs
      while (timelineNext < timeline.length && timeline[timelineNext].at <= timelineAt) timeline[timelineNext++].run()
      if (timelineNext >= timeline.length) timeline = []
      else delta = 1
    }
    for (let k = 0; k < globals.length; k++) delta = Math.max(delta, globals[k].step(dtMs))
    for (let k = 0; k < layers.length; k++) {
      const l = layers[k]
      delta = Math.max(delta, l.e.step(dtMs), l.pull.step(dtMs), l.hi.step(dtMs), l.dim.step(dtMs), l.fade.step(dtMs), l.slide.step(dtMs))
      if (l.flex > 1e-4) delta = Math.max(delta, l.flex)
    }
    if (scroll.moving) placeCamera()
    layout(dtMs)
    render()
    return delta
  }

  const governor =
    mode === "live"
      ? new FrameGovernor(tier, dpr, (step) => {
          if (step.kind === "dpr") {
            dpr = step.dpr
            renderer.setPixelRatio(dpr)
            resize()
          } else if (step.kind === "basic") {
            basic = true
            applyBasic()
          } else {
            options.onFallback?.("slow")
            dispose()
          }
        })
      : null

  const loop: RenderLoop = createLoop(
    frame,
    (ms) => governor?.sample(ms),
    () => {
      governor?.reset()
      // the scene is still: see what this screen does on its own (battery saving may have started)
      probeCadence()
    }
  )

  let stopProbe: (() => void) | null = null
  function probeCadence() {
    stopProbe?.()
    stopProbe = measureCadence((ms) => {
      stopProbe = null
      governor?.setCadence(ms)
    })
  }

  function wake() {
    if (disposed || lost || poster) return
    stopProbe?.()
    stopProbe = null
    loop.wake()
  }

  function applyBasic() {
    key.visible = !basic
    fill.visible = !basic
    rim.visible = !basic
    scene.environment = basic ? null : (envTarget?.texture ?? null)
    for (const l of layers) {
      if (!l.mesh || !l.slab) continue
      setSlabTones(l.slab, basic)
      if (basic) {
        applyFlex(l.slab, 0)
        l.flex = 0
      }
      l.mesh.material = basic ? basicMaterials(l) : [l.sideStd!, l.faceStd!]
    }
  }

  // ---- choreography ---------------------------------------------------------------------------
  function runTimeline(events: { at: number; run: () => void }[]) {
    timeline = events.sort((a, b) => a.at - b.at)
    timelineAt = 0
    timelineNext = 0
  }

  /** Drop the intro's remaining steps, including the one that would have hidden the dimension line */
  function cancelTimeline() {
    if (!timeline.length) return
    timeline = []
    options.onDimension?.({ a: { x: 0, y: 0 }, b: { x: 0, y: 0 }, visible: false })
  }

  function full() {
    return motion === "full" && !poster && mode === "live"
  }

  function finishAll() {
    if (timeline.length) {
      while (timelineNext < timeline.length) timeline[timelineNext++].run()
      timeline = []
    }
    for (const s of globals) s.finish()
    for (const l of layers) {
      l.e.finish()
      l.pull.finish()
      l.hi.finish()
      l.dim.finish()
      l.fade.finish()
      l.slide.finish()
      l.flex = 0
      if (l.slab && !basic) applyFlex(l.slab, 0)
    }
  }

  function renderStill() {
    finishAll()
    placeCamera()
    layout(0)
    render()
  }

  function closedDimension(): DimensionLine {
    // the closed stack's thickness, along the floor on the visible (right) side
    const n = layers.length
    const last = layers[n - 1]
    const depth = last ? last.behind + last.t : 0
    const maxW = layers.reduce((m, l) => Math.max(m, l.w), 0)
    stack.updateMatrixWorld()
    camera.updateMatrixWorld()
    const y = -(floorY + FLOAT)
    _v.set(maxW / 2 + 0.25, y, depth / 2)
    _w.set(maxW / 2 + 0.25, y, -depth / 2)
    stack.localToWorld(_v).project(camera)
    stack.localToWorld(_w).project(camera)
    return {
      visible: true,
      a: { x: (_v.x + 1) / 2, y: (1 - _v.y) / 2 },
      b: { x: (_w.x + 1) / 2, y: (1 - _w.y) / 2 },
    }
  }

  let introPending = false
  let interacted = false
  let visibleRatio = 0

  function introAllowed() {
    if (!full() || interacted) return false
    try {
      return sessionStorage.getItem(INTRO_KEY) !== "1"
    } catch {
      return true
    }
  }

  function playIntro() {
    if (!full() || !spec) return
    introPending = false
    try {
      sessionStorage.setItem(INTRO_KEY, "1")
    } catch {
      // storage blocked: the intro may play again next visit, which is harmless
    }
    const active = baseActive
    const n = layers.length
    const events: { at: number; run: () => void }[] = []
    events.push({
      at: 0,
      run: () => {
        for (const l of layers) {
          l.e.tweenTo(0, 320, ease.move)
          l.pull.tweenTo(0, 320, ease.move)
          l.hi.tweenTo(0, 200, ease.move)
          l.dim.snap(1)
        }
        pass.snap(-25)
        pass.tweenTo(0, 2400, ease.move)
      },
    })
    events.push({ at: 320, run: () => options.onDimension?.(closedDimension()) })
    events.push({
      at: 440,
      run: () => {
        options.onDimension?.({ visible: false, a: { x: 0, y: 0 }, b: { x: 0, y: 0 } })
        layers.forEach((l, i) => l.e.tweenTo(1, 560, ease.enter, i * 60))
      },
    })
    events.push({
      at: Math.max(1000, 440 + (n - 1) * 60 + 300),
      run: () => {
        const l = layers[active]
        if (!l) return
        l.pull.tweenTo(1, 300, ease.enter)
        l.hi.tweenTo(1, 300, ease.enter)
      },
    })
    runTimeline(events)
    wake()
  }

  function setActive(index: number | null) {
    if (file) return
    const target = index ?? baseActive
    layers.forEach((l, i) => {
      const on = i === target
      if (full()) {
        l.pull.dampTo(on ? 1 : 0, 9)
        l.hi.tweenTo(on ? 1 : 0, 140, ease.ui)
        l.dim.tweenTo(index === null || on ? 1 : 0.85, 140, ease.ui)
      } else {
        // calm: only the colour moves to the layer, as a finished drawing
        l.hi.snap(on ? 1 : 0)
      }
    })
    if (full()) wake()
    else if (!poster) renderStill()
  }

  async function setSpec(next: StackSpec, how: "swap" | "instant" = "swap") {
    const my = ++token
    cancelTimeline()
    const animate = how === "swap" && full() && layers.length > 0
    if (animate) {
      for (const l of layers) {
        l.e.tweenTo(0, 280, ease.move)
        l.pull.tweenTo(0, 280, ease.move)
        l.hi.tweenTo(0, 200, ease.move)
        l.dim.tweenTo(1, 140, ease.ui)
      }
      wake()
    }
    const [prepared] = await Promise.all([prepare(next, null), animate ? new Promise((r) => setTimeout(r, 280)) : null])
    if (my !== token || disposed) return
    install(prepared)
    if (!animate) {
      restState(next.active)
      if (poster || !full()) renderStill()
      else {
        placeCamera()
        layout(0)
        render()
      }
      return
    }
    const n = layers.length
    layers.forEach((l, i) => {
      l.e.snap(0)
      l.e.tweenTo(1, 560, ease.enter, i * 50)
      l.pull.snap(0)
      l.hi.snap(0)
    })
    const a = layers[next.active]
    if (a) {
      const at = 560 + (n - 1) * 50 - 160
      a.pull.tweenTo(1, 260, ease.enter, at)
      a.hi.tweenTo(1, 260, ease.enter, at)
    }
    wake()
  }

  async function openFile(next: EngineFile) {
    const my = ++token
    cancelTimeline()
    const animate = full()
    if (animate && layers.length) {
      for (const l of layers) l.fade.tweenTo(0, 200, ease.ui)
      wake()
    }
    const [prepared] = await Promise.all([prepare(null, next), animate ? new Promise((r) => setTimeout(r, 200)) : null])
    if (my !== token || disposed) return
    install(prepared)
    restState(0, !!next.accent)
    ghost.snap(0)
    if (!animate) {
      renderStill()
      return
    }
    const front = layers[0]
    front.slide.snap(1)
    front.slide.tweenTo(0, 420, ease.enter)
    for (let i = 1; i < layers.length; i++) {
      layers[i].fade.snap(0)
      layers[i].fade.tweenTo(1, 240, ease.ui, 300 + (i - 1) * 50)
    }
    wake()
  }

  function setGhost(on: boolean) {
    if (full()) {
      ghost.tweenTo(on ? 1 : 0, 260, ease.move)
      wake()
    } else {
      ghost.snap(on ? 1 : 0)
      if (!poster) renderStill()
    }
  }

  function setExplode(value: number, how: "spring" | "instant" = "spring") {
    const v = MathUtils.clamp(value, 0, 1)
    interacted = true
    // the person has taken over: the intro neither starts later nor finishes over their choice
    introPending = false
    if (timeline.length) {
      cancelTimeline()
      const l = layers[baseActive]
      l?.pull.tweenTo(1, 300, ease.enter)
      l?.hi.tweenTo(1, 300, ease.enter)
    }
    for (const l of layers) {
      if (how === "instant" || !full()) l.e.snap(v)
      else l.e.springTo(v, PROGRAM_SPRING.omega, PROGRAM_SPRING.zeta)
    }
    if (full()) wake()
    else if (!poster) {
      placeCamera()
      layout(0)
      render()
    }
  }

  // ---- input ----------------------------------------------------------------------------------
  const pointerTarget = options.pointerTarget ?? stage
  const onPointerMove = (e: PointerEvent) => {
    if (!pointerOn() || e.pointerType !== "mouse") return
    const r = stage.getBoundingClientRect()
    const nx = MathUtils.clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 2), -1, 1)
    const ny = MathUtils.clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 2), -1, 1)
    yaw.dampTo(5 * nx, 4)
    pitch.dampTo(2.5 * ny, 4)
    lightAz.dampTo(12 * nx, 3)
    lightEl.dampTo(5 * ny, 3)
    wake()
  }
  const onPointerLeave = () => {
    if (!pointerOn()) return
    yaw.dampTo(0, 4)
    pitch.dampTo(0, 4)
    lightAz.dampTo(0, 3)
    lightEl.dampTo(0, 3)
    wake()
  }

  let dragId = -1
  let dragX = 0
  let dragY = 0
  let dragE0 = 1
  let dragging = false
  let dragRaw = 1
  const onDown = (e: PointerEvent) => {
    if (!dragOn() || !layers.length || e.button !== 0) return
    dragId = e.pointerId
    dragX = e.clientX
    dragY = e.clientY
    dragging = false
    dragE0 = layers[layers.length - 1].e.value
  }
  const onMove = (e: PointerEvent) => {
    if (e.pointerId !== dragId) return
    // the button came up outside the stage, before the drag had captured the pointer
    if (e.buttons === 0) {
      onUp(e)
      return
    }
    const dx = e.clientX - dragX
    const dy = e.clientY - dragY
    if (!dragging) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) {
        if (Math.abs(dy) > 10) dragId = -1
        return
      }
      dragging = true
      dragX = e.clientX
      interacted = true
      introPending = false
      if (timeline.length) finishAll()
      options.onInteract?.()
      try {
        stage.setPointerCapture(e.pointerId)
      } catch {
        // capture can fail if the pointer is already gone
      }
    }
    const raw = dragE0 + (e.clientX - dragX) / 180
    dragRaw = raw
    const v = raw > 1 ? Math.min(POSE.explodeMax, 1 + (raw - 1) * POSE.rubber) : Math.max(0, raw)
    for (const l of layers) l.e.snap(v)
    const out = MathUtils.clamp(v, 0, 1)
    if (Math.abs(out - explodeOut) > 0.005) {
      explodeOut = out
      options.onExplode?.(out)
    }
    wake()
  }
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== dragId) return
    dragId = -1
    if (!dragging) return
    dragging = false
    const target = dragRaw < 0.25 ? 0 : 1
    for (const l of layers) l.e.springTo(target, RELEASE_SPRING.omega, RELEASE_SPRING.zeta)
    explodeOut = target
    options.onExplode?.(target)
    wake()
  }

  // ---- lifecycle ------------------------------------------------------------------------------
  let resizeRaf = 0
  const ro = new ResizeObserver(() => {
    if (resizeRaf) return
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0
      if (disposed) return
      resize()
      if (loop.running) return
      layout(0)
      render()
    })
  })
  const io = new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1]
      visibleRatio = entry.isIntersecting ? entry.intersectionRatio : 0
      loop.setPaused("offscreen", !entry.isIntersecting)
      if (introPending && visibleRatio >= 0.5) playIntro()
    },
    { threshold: [0, 0.01, 0.5] }
  )
  const onVisibility = () => loop.setPaused("hidden", document.hidden)
  const onLost = (e: Event) => {
    e.preventDefault()
    if (disposed) return
    lost = true
    options.onFallback?.("context-lost")
    dispose()
  }

  canvas.addEventListener("webglcontextlost", onLost)
  if (!poster) {
    ro.observe(stage)
    io.observe(stage)
    document.addEventListener("visibilitychange", onVisibility)
    pointerTarget.addEventListener("pointermove", onPointerMove)
    pointerTarget.addEventListener("pointerleave", onPointerLeave)
    stage.addEventListener("pointerdown", onDown)
    stage.addEventListener("pointermove", onMove)
    stage.addEventListener("pointerup", onUp)
    stage.addEventListener("pointercancel", onUp)
  }

  function dispose() {
    if (disposed) return
    disposed = true
    token++
    loop.stop()
    stopProbe?.()
    if (resizeRaf) cancelAnimationFrame(resizeRaf)
    ro.disconnect()
    io.disconnect()
    document.removeEventListener("visibilitychange", onVisibility)
    pointerTarget.removeEventListener("pointermove", onPointerMove)
    pointerTarget.removeEventListener("pointerleave", onPointerLeave)
    stage.removeEventListener("pointerdown", onDown)
    stage.removeEventListener("pointermove", onMove)
    stage.removeEventListener("pointerup", onUp)
    stage.removeEventListener("pointercancel", onUp)
    clearLayers()
    flat.dispose()
    floorMat.dispose()
    blobTex.dispose()
    contactTex.dispose()
    for (const t of textures) t.dispose()
    textures.clear()
    envTarget?.dispose()
    envTarget = null
    scene.environment = null
    renderer.dispose()
    canvas.removeEventListener("webglcontextlost", onLost)
    if (!lost) renderer.forceContextLoss()
  }

  // ---- first frame ----------------------------------------------------------------------------
  try {
    install(await prepare(options.spec, null))
  } catch {
    dispose()
    options.onFallback?.("no-context")
    return null
  }
  if (disposed) return null
  restState(options.spec.active)
  placeCamera()
  layout(0)
  try {
    await renderer.compileAsync(scene, camera)
  } catch {
    // compileAsync is an optimisation; render() compiles anyway
  }
  if (disposed) return null
  if (governor) {
    // before anything moves, learn the screen's own frame rate (about 0.15 s; never wait long for it)
    await new Promise<void>((resolve) => {
      const cancel = measureCadence((ms) => {
        governor.setCadence(ms)
        resolve()
      })
      setTimeout(() => {
        cancel()
        resolve()
      }, 600)
    })
    if (disposed) return null
  }
  render()
  options.onReady?.()
  if (options.intro && introAllowed()) {
    introPending = true
    // the IntersectionObserver plays it once the stage is at least half visible
    if (visibleRatio >= 0.5) playIntro()
  }

  return {
    setSpec: (s, how) => void setSpec(s, how),
    setActive,
    setExplode,
    setScrollProgress(p) {
      if (!full()) return
      scroll.dampTo(MathUtils.clamp(p, 0, 1), 8)
      if (visibleRatio > 0) wake()
    },
    setPaused(paused) {
      loop.setPaused("owner", paused)
    },
    setMotion(next) {
      if (next === motion) return
      motion = next
      if (next === "calm") {
        introPending = false
        yaw.dampTo(0, 4)
        pitch.dampTo(0, 4)
        lightAz.dampTo(0, 3)
        lightEl.dampTo(0, 3)
        scroll.snap(0)
        renderStill()
      }
    },
    setComposition(next) {
      if (next === composition) return
      composition = next
      if (spec) {
        fit = fitSpec(spec, composition)
      } else if (file) {
        const f = file
        fit = fitStack(layers.map((l) => ({ shape: f.facts.shape, t: l.t, w: l.w, h: l.h })), composition)
      }
      resize()
      layout(0)
      render()
    },
    openFile,
    setGhost,
    playIntro,
    wake,
    capture() {
      renderStill()
      return anchors.map((a) => ({ x: a.x, y: a.y }))
    },
    get info() {
      return {
        frames,
        worstMs: governor?.worst ?? 0,
        p90Ms: governor?.lastP90 ?? 0,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        dpr,
        basic,
      }
    },
    dispose,
  }
}
