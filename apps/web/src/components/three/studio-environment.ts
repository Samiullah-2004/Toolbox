// The studio the paper is lit in, built from a few glowing panels instead of a downloaded HDR file
// (the CSP allows no external assets, and nothing here needs one). A warm softbox top-left matches
// the key light and every CSS shadow on the site, a cool strip behind on the right gives the back
// sheets a rim, a faint bounce comes from the front and a ring sits overhead. PMREM blurs it into
// the image-based light the paper's roughness reads; the throwaway scene is freed straight after.

import {
  BackSide,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PMREMGenerator,
  PlaneGeometry,
  RingGeometry,
  Scene,
  SphereGeometry,
  type WebGLRenderTarget,
  type WebGLRenderer,
} from "three"

function panel(scene: Scene, geometry: PlaneGeometry | RingGeometry, hex: number, strength: number, x: number, y: number, z: number) {
  const material = new MeshBasicMaterial({ color: new Color(hex).multiplyScalar(strength), side: DoubleSide, toneMapped: false })
  const mesh = new Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.lookAt(0, 0, 0)
  scene.add(mesh)
  return mesh
}

/** Bakes the studio into a PMREM render target. The caller owns (and disposes) the target. */
export function bakeStudioEnvironment(renderer: WebGLRenderer, size: number): WebGLRenderTarget {
  const studio = new Scene()
  const room = new Mesh(new SphereGeometry(20, 32, 16), new MeshBasicMaterial({ color: 0x0e0e0d, side: BackSide, toneMapped: false }))
  studio.add(room)
  panel(studio, new PlaneGeometry(6, 4), 0xfff1e0, 2.2, -5, 7, 4) // key softbox
  panel(studio, new PlaneGeometry(0.6, 8), 0xdce6ff, 3.0, 6, 4, -5) // cool rim strip
  panel(studio, new PlaneGeometry(10, 6), 0xffffff, 0.35, 0, 1, 9) // front bounce
  const ring = panel(studio, new RingGeometry(1.5, 2, 48), 0xffffff, 0.8, 0, 10, 0) // top ring, facing down
  ring.lookAt(0, 0, 0)

  const generator = new PMREMGenerator(renderer)
  const target = generator.fromScene(studio, 0.04, 0.1, 100, { size })
  generator.dispose()
  studio.traverse((object) => {
    if (object instanceof Mesh) {
      object.geometry.dispose()
      ;(object.material as MeshBasicMaterial).dispose()
    }
  })
  return target
}
