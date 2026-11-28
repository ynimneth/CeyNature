import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'

function App() {
  return (
    <main className="page-shell">
      <nav className="nav" aria-label="Main navigation">
        <a className="brand" href="/" aria-label="Ceynature Tours home">CEYNATURE</a>
        <span className="nav-note">Sri Lanka, naturally</span>
      </nav>

      <section className="hero" aria-labelledby="hero-title">
        <p className="eyebrow">A new way to wander</p>
        <h1 id="hero-title">Wild places.<br /><em>Warm welcomes.</em></h1>
        <p className="intro">Slow travel, local knowledge, and unforgettable days across the island we call home.</p>
        <div className="hero-actions">
          <a className="button button-primary" href="mailto:hello@ceynature.tours?subject=Stay%20in%20touch">Stay in touch <span aria-hidden="true">↗</span></a>
          <span className="launch-note">Launching soon · Prelaunch preview</span>
        </div>
      </section>

      <section className="values" aria-label="Our approach">
        <article><span>01</span><h2>Rooted here</h2><p>Journeys shaped by people who know every bend in the road.</p></article>
        <article><span>02</span><h2>Lightly held</h2><p>Considered travel that leaves room for the unexpected.</p></article>
        <article><span>03</span><h2>Fully felt</h2><p>More time outside. More stories to take home.</p></article>
      </section>

      <footer><span>© {new Date().getFullYear()} Ceynature Tours</span><span>Made for the curious</span></footer>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
