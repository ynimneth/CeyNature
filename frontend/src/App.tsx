import { ArrowUpRight } from 'lucide-react'

export function App() {
  return (
    <main className="min-h-screen bg-ivory text-forest">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-8 lg:px-12" aria-label="Main navigation">
        <a className="font-medium tracking-[0.22em]" href="/" aria-label="Ceynature Tours home">CEYNATURE</a>
        <span className="text-xs uppercase tracking-[0.18em] text-forest/60">Sri Lanka, naturally</span>
      </nav>

      <section className="mx-auto max-w-7xl px-6 pb-32 pt-28 lg:px-12 lg:pb-48 lg:pt-44" aria-labelledby="hero-title">
        <p className="mb-6 text-xs uppercase tracking-[0.18em] text-nature">A new way to wander</p>
        <h1 id="hero-title" className="max-w-4xl font-display text-6xl leading-[0.94] tracking-[-0.055em] sm:text-8xl lg:text-[9rem]">Wild places.<br /><em>Warm welcomes.</em></h1>
        <p className="mt-9 max-w-md leading-7 text-forest/75">Slow travel, local knowledge, and unforgettable days across the island we call home.</p>
        <div className="mt-9 flex flex-wrap items-center gap-6">
          <a className="inline-flex items-center gap-6 bg-gold px-4 py-3 text-sm text-forest transition hover:bg-gold/80 focus:outline-none focus:ring-2 focus:ring-forest focus:ring-offset-2" href="#prelaunch">Explore Sri Lanka <ArrowUpRight size={16} aria-hidden="true" /></a>
          <span className="text-xs text-forest/60">Launching soon · Prelaunch preview</span>
        </div>
      </section>

      <section id="prelaunch" className="mx-auto grid max-w-7xl gap-8 border-t border-forest/20 px-6 py-10 sm:grid-cols-3 lg:px-12 lg:pb-24" aria-label="Our approach">
        {[['01', 'Rooted here', 'Journeys shaped by people who know every bend in the road.'], ['02', 'Lightly held', 'Considered travel that leaves room for the unexpected.'], ['03', 'Fully felt', 'More time outside. More stories to take home.']].map(([number, title, description]) => (
          <article key={number}>
            <span className="text-xs text-nature">{number}</span>
            <h2 className="mt-3 font-display text-3xl">{title}</h2>
            <p className="mt-2 max-w-xs text-sm leading-6 text-forest/70">{description}</p>
          </article>
        ))}
      </section>

      <footer className="mx-auto flex max-w-7xl justify-between border-t border-forest/20 px-6 py-5 text-[.65rem] uppercase tracking-[0.12em] text-forest/60 lg:px-12">
        <span>© {new Date().getFullYear()} Ceynature Tours</span><span>Made for the curious</span>
      </footer>
    </main>
  )
}
