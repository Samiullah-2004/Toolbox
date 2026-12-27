// The CSS stack gallery. URL params: theme=light|dark, motion=full|calm, only=<section>, cat=<id>,
// labels=leaders|list|none (hero/header), phase=before|after (moves).
import { StrictMode, useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import "virtual:tokens.css"
import "./harness.css"
import { LayerStack } from "@/components/stack/layer-stack"
import { MiniStack } from "@/components/stack/mini-stack"
import { MoveStack } from "@/components/stack/move-stack"
import { Slab } from "@/components/stack/slab"
import { aboutStack, categoryStacks, deviceStack, notFoundStack, serverStack, type MoveId } from "@/components/stack/specs"
import { categories, type CategoryId } from "@/lib/tools"

const q = new URLSearchParams(location.search)
const only = q.get("only")
const catFilter = q.get("cat") as CategoryId | null
const cats = categories.map((c) => c.id).filter((c) => !catFilter || c === catFilter)
const MOVES: MoveId[] = ["take-apart", "lift-out", "squeeze", "put-together", "re-make"]
const TINT_DARK: Record<CategoryId, string> = {
  pdf: "var(--tint-pdf)",
  video: "var(--tint-video)",
  audio: "var(--tint-audio)",
  image: "var(--tint-image)",
  speech: "var(--tint-speech)",
  utility: "var(--tint-utility)",
}

function setParam(k: string, v: string) {
  const u = new URL(location.href)
  u.searchParams.set(k, v)
  history.replaceState(null, "", u)
}

function show(section: string) {
  return !only || only === section
}

function Gallery() {
  const [theme, setTheme] = useState(q.get("theme") ?? "light")
  const [motion, setMotion] = useState(q.get("motion") ?? "full")
  const [phase, setPhase] = useState<"before" | "after">((q.get("phase") as "before" | "after") ?? "before")
  const labels = (q.get("labels") as "leaders" | "list" | "none") ?? "leaders"
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
    document.documentElement.dataset.motion = motion
  }, [theme, motion])
  return (
    <>
      {q.get("bar") === "0" ? null : (
        <div className="bar">
          {["light", "dark"].map((t) => (
            <button key={t} aria-pressed={theme === t} onClick={() => (setTheme(t), setParam("theme", t))}>
              {t}
            </button>
          ))}
          {["full", "calm"].map((m) => (
            <button key={m} aria-pressed={motion === m} onClick={() => (setMotion(m), setParam("motion", m))}>
              {m}
            </button>
          ))}
          <button aria-pressed={phase === "after"} onClick={() => setPhase((p) => (p === "before" ? "after" : "before"))}>
            play moves ({phase})
          </button>
        </div>
      )}

      {show("hero") ? (
        <div>
          {cats.map((c) => (
            <section key={c} className="band dark studio" style={{ ["--hero-tint" as string]: TINT_DARK[c] }}>
              <h2>hero · {c}</h2>
              <div style={{ maxWidth: 1100 }}>
                <LayerStack spec={categoryStacks[c]} size="hero" labels={labels} arrival="view" />
              </div>
              <p className="type-figures" style={{ color: "var(--muted-foreground)" }}>
                {categoryStacks[c].caption}
              </p>
            </section>
          ))}
        </div>
      ) : null}

      {show("header") ? (
        <section className="band stage-band">
          <h2>header (4:3) · leaders ≥1024, list below</h2>
          <div className="grid wide">
            {cats.map((c) => (
              <div className="cell" key={c}>
                <LayerStack spec={categoryStacks[c]} size="header" labels={labels} arrival />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {show("panel") ? (
        <section className="band">
          <h2>panel (1:1) · list labels</h2>
          <div className="grid">
            {cats.map((c) => (
              <div className="cell" key={c}>
                <LayerStack spec={categoryStacks[c]} size="panel" labels="list" />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {show("pages") ? (
        <section className="band">
          <h2>page stacks · about, 404 (leaders), device and server (none)</h2>
          <div className="grid wide">
            <div className="cell">
              <LayerStack spec={aboutStack} size="panel" labels="leaders" />
            </div>
            <div className="cell">
              <LayerStack spec={notFoundStack} size="panel" labels="leaders" />
            </div>
            <div className="cell">
              <LayerStack spec={deviceStack} size="panel" labels="none" arrival="view" />
              <p>{deviceStack.caption}</p>
            </div>
            <div className="cell">
              <LayerStack spec={serverStack} size="panel" labels="none" arrival="view" />
              <p>{serverStack.caption}</p>
            </div>
          </div>
        </section>
      ) : null}

      {show("mini") ? (
        <section className="band">
          <h2>MiniStack · 48 / 72 / 120 / 160 (hover a cell to open)</h2>
          {([160, 120, 72, 48] as const).map((size) => (
            <div className="minis" key={size} style={{ marginBottom: 16 }}>
              {cats.map((c) => (
                <a key={c} href="#" className="mini-cell group/stack" onClick={(e) => e.preventDefault()}>
                  <MiniStack spec={categoryStacks[c]} size={size} />
                </a>
              ))}
            </div>
          ))}
        </section>
      ) : null}

      {show("moves") ? (
        <section className="band stage-band">
          <h2>MoveStack · before / after (row) and sticky ({phase})</h2>
          <div className="moves">
            {MOVES.map((m) => (
              <div className="cell" key={m}>
                <div className="move-pair">
                  <MoveStack move={m} phase="before" size="row" />
                  <MoveStack move={m} phase="after" size="row" />
                </div>
                <div className="sticky-box">
                  <MoveStack move={m} phase={phase} size="sticky" />
                </div>
                <p>{m}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {show("slabs") ? (
        <section className="band">
          <h2>Slab · page, frame, photo, strip, square, phantom, file-type</h2>
          <div className="slabs">
            <Slab shape="page" face="letter" spine="pdf" />
            <Slab shape="frame" face="video-frame" spine="video" style={{ width: 140 }} />
            <Slab shape="photo" face="person" spine="image" style={{ width: 140 }} />
            <Slab shape="strip" face="waveform" spine="audio" style={{ width: 160 }} thickness={8} />
            <Slab shape="square" face="qr" spine="utility" />
            <Slab shape="page" phantom />
            <Slab shape="page" face="file-type" style={{ width: 160 }} thickness={12} />
          </div>
        </section>
      ) : null}
    </>
  )
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Gallery />
  </StrictMode>,
)
