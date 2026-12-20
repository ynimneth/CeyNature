import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Leaf, Pause, Play } from 'lucide-react'
import { animate } from 'motion/mini'
import { Link } from 'react-router-dom'
import type { Tour, Destination, Experience, JournalPost } from '../types/content'
import { ButtonLink, Container, ExperienceCard, JournalCard, Notice, TourCard, TravelImage } from '../components/ui'

const scenes = [
  { placement: 'home', name: 'Sigiriya' },
  { placement: 'nuwara-eliya', name: 'Tea country' },
  { placement: 'tangalle', name: 'Tangalle' },
]

function IslandHero() {
  const [scene, setScene] = useState(0)
  const [paused, setPaused] = useState(false)
  const current = scenes[scene]
  return <section className="island-hero" aria-label="Sri Lanka private journeys">
    <div key={current.placement} className={paused ? 'scene paused' : 'scene'}>
      <TravelImage placement={current.placement} label={current.name} priority={scene === 0} sizes="100vw" />
    </div>
    <Container className="island-copy">
      <p className="eyebrow">Sri Lanka Private Journeys</p>
      <h1 className="font-display">Breathe Deep.<br /><em>Discover Sri Lanka.</em></h1>
      <p>Thoughtful, personalised draft journeys for curious travellers who want to feel the island at a more human pace.</p>
      <div className="scene-actions">
        <ButtonLink to="/tours">Explore our journeys</ButtonLink>
        <ButtonLink to="/tailor-made" secondary>Tailor your journey</ButtonLink>
      </div>
    </Container>
    <Container className="scene-picks">
      <div role="group" aria-label="Choose a landscape">
        {scenes.map(({ name }, index) => <button key={name} type="button" onClick={() => setScene(index)}
          aria-pressed={scene === index}><span aria-hidden="true">0{index + 1}</span>{name}</button>)}
      </div>
      <button className="pause-scene" type="button" onClick={() => setPaused(value => !value)}
        aria-label={paused ? 'Resume landscape motion' : 'Pause landscape motion'}>
        {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
      </button>
    </Container>
  </section>
}

export function Botanical() {
  return <svg viewBox="0 0 120 170" className="botanical" fill="none" stroke="currentColor" strokeWidth="1.1" aria-hidden="true">
    <path d="M12 167Q82 82 88 12M41 126Q16 109 18 66Q48 85 41 126M43 122Q70 90 109 91Q81 123 43 122M65 81Q34 62 42 24Q65 49 65 81M68 74Q84 42 115 36Q100 63 68 74M83 39Q71 22 91 2Q95 24 83 39"/>
    <path d="M24 84L41 126L88 99M49 46L65 81M68 74L101 46"/>
  </svg>
}

// Keep the content rendered even without motion support or JavaScript.
function reveal(node: HTMLElement | null) {
  if (!node || !window.IntersectionObserver || !node.animate) return
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
  if (preference.matches) return
  let cancel: (() => void) | undefined
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    observer.disconnect()
    if (preference.matches) return
    const effect = animate(node, { opacity: [.7, 1], transform: ['translateY(16px)', 'translateY(0)'] }, { duration: .62 })
    cancel = () => effect.cancel()
  })
  const stop = () => { observer.disconnect(); cancel?.() }
  preference.addEventListener('change', stop)
  observer.observe(node)
  return () => { stop(); preference.removeEventListener('change', stop) }
}

function Editorial({ dark = false }: { dark?: boolean }) {
  return <section className={dark ? 'island-story woodland' : 'island-story'}>
    <Container className="story-pair">
      <div className="story-frame" ref={reveal}>
        <TravelImage placement={dark ? 'udawalawe' : 'ella'} label={dark ? 'Udawalawe' : 'Ella'} sizes="(max-width: 700px) 88vw, 540px" />
        <Botanical />
      </div>
      <div>
        <p className="eyebrow">{dark ? 'Nature & slow travel' : 'A different pace'}</p>
        <h2 className="font-display">{dark ? <>Space to breathe.<br /><em>Time to reconnect.</em></> : <>Travel deeper.<br /><em>Live slower.</em></>}</h2>
        {dark ? <>
          <p>More time outside. More stories to take home.</p>
          <TextLink to="/experiences">Explore experiences</TextLink>
        </> : <>
          <p>Ceynature is a prelaunch travel concept for private journeys shaped around the way you want to move, pause and look closer.</p>
          <p>Local context before a checklist. A considered frame with space for the unexpected.</p>
          <TextLink to="/about">About Ceynature</TextLink>
        </>}
      </div>
    </Container>
  </section>
}

function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link className="editorial-link" to={to}>{children}<ArrowUpRight aria-hidden="true" size={18} /></Link>
}

function JourneyRail({ tours }: { tours: Tour[] }) {
  const rail = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: true, end: true })
  useEffect(() => {
    const node = rail.current
    if (!node || !window.ResizeObserver) return
    const measure = () => {
      const start = node.scrollLeft <= 2
      const end = node.scrollLeft + node.clientWidth >= node.scrollWidth - 2
      setEdges(old => old.start === start && old.end === end ? old : { start, end })
    }
    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(node)
    node.addEventListener('scroll', measure, { passive: true })
    return () => { node.removeEventListener('scroll', measure); resize.disconnect() }
  }, [tours.length])

  function move(direction: number) {
    const node = rail.current
    if (!node || node.children.length < 2) return
    const step = node.children[1].getBoundingClientRect().left - node.children[0].getBoundingClientRect().left
    node.scrollBy({ left: direction * step })
  }

  return <div role="region" aria-label="Featured journeys" aria-roledescription="carousel">
    {!(edges.start && edges.end) && <div className="rail-buttons">
      <button type="button" aria-controls="journeys" aria-label="Previous journey" aria-disabled={edges.start} onClick={() => !edges.start && move(-1)}><ArrowLeft aria-hidden="true" /></button>
      <button type="button" aria-controls="journeys" aria-label="Next journey" aria-disabled={edges.end} onClick={() => !edges.end && move(1)}><ArrowRight aria-hidden="true" /></button>
    </div>}
    <div id="journeys" className="journey-rail" ref={rail}>
      {tours.map(tour => <TourCard key={tour.id} tour={tour} />)}
    </div>
  </div>
}

function IslandGallery({ places }: { places: Destination[] }) {
  return <div className="island-gallery">
    {places.slice(0, 5).map((place, index) => <Link key={place.slug} className="group" to={`/destinations/${place.slug}`}>
      <TravelImage placement={place.slug} label={place.name} sizes={index === 0 ? '(max-width: 700px) 100vw, 600px' : '(max-width: 700px) 100vw, 360px'} />
      <div><span>{place.region}</span><h3 className="font-display">{place.name}</h3><ArrowUpRight aria-hidden="true" /></div>
    </Link>)}
  </div>
}

function Collection({ title, eyebrow, children, link, to, status }: {
  title: string; eyebrow: string; children: ReactNode; link: string; to: string; status?: string
}) {
  return <section className={`island-collection ${to === '/tours' || to === '/experiences' ? 'bg-sage' : ''}`}>
    <Container>
      <div className="collection-title"><div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="font-display">{title}</h2>
      </div><TextLink to={to}>{link}</TextLink></div>
      {status ? <div className="catalog-state" role="status"><Leaf aria-hidden="true" />{status}</div> : children}
    </Container>
  </section>
}

type HomeProps = {
  tours: Tour[]; destinations: Destination[]; experiences: Experience[]; journalPosts: JournalPost[]
  states?: Partial<Record<'tours' | 'places' | 'experiences' | 'journal', string>>
}

export function HomeView({ tours, destinations, experiences, journalPosts, states }: HomeProps) {
  return <>
    <IslandHero />
    <Editorial />
    <Collection eyebrow="Draft journeys" title="Journeys to make your own." link="See all draft journeys" to="/tours" status={states?.tours}>
      <Notice>These illustrative routes are starting points for owner review, not live packages, prices or availability.</Notice>
      <JourneyRail tours={tours} />
    </Collection>
    <Editorial dark />
    <Collection eyebrow="The island in chapters" title="Start with a place, follow a feeling." link="All destinations" to="/destinations" status={states?.places}>
      <IslandGallery places={destinations} />
    </Collection>
    <Collection eyebrow="Ways to travel" title="Island experiences." link="All experiences" to="/experiences" status={states?.experiences}>
      <div className="island-cards">{experiences.slice(0, 3).map(item => <ExperienceCard key={item.slug} experience={item} />)}</div>
    </Collection>
    <Collection eyebrow="Journal" title="Useful thoughts for the road." link="Read the travel journal" to="/blog" status={states?.journal}>
      <div className="island-cards">{journalPosts.map(post => <JournalCard key={post.slug} post={post} />)}</div>
    </Collection>
    <section className="planner-invite">
      <Container>
        <Botanical />
        <p className="eyebrow">Made around you</p>
        <h2 className="font-display">Every journey begins<br /><em>with a breath.</em></h2>
        <ButtonLink to="/tailor-made">Begin the demo planner</ButtonLink>
        <p>Prelaunch preview · No inquiries, bookings or payments</p>
      </Container>
    </section>
  </>
}
