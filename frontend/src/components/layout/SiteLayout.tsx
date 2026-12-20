import { ArrowUpRight, Menu, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigationType } from 'react-router-dom'
import primaryLogo from '../../assets/brand/ceynature-primary-logo.png'
import lightLogo from '../../assets/brand/ceynature-white-logo-dark-background.png'
import { Container } from '../ui'

const navItems = [['/tours', 'Tours'], ['/destinations', 'Destinations'], ['/experiences', 'Experiences'], ['/about', 'About'], ['/blog', 'Journal']]
const explore = [['/tours', 'Journeys'], ['/destinations', 'Destinations'], ['/experiences', 'Experiences'], ['/blog', 'Travel journal']]
const information = [['/about', 'About'], ['/contact', 'Contact'], ['/privacy', 'Privacy draft'], ['/terms', 'Terms draft'], ['/cancellation', 'Cancellation draft']]

function FloatingHeader() {
  const [open, setOpen] = useState(false)
  const header = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const close = () => setOpen(false)

  useEffect(() => {
    const update = () => header.current?.classList.toggle('is-scrolled', window.scrollY > 48)
    const desktop = window.matchMedia('(min-width: 1024px)')
    update()
    window.addEventListener('scroll', update, { passive: true })
    desktop.addEventListener('change', close)
    return () => {
      window.removeEventListener('scroll', update)
      desktop.removeEventListener('change', close)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    header.current?.querySelector<HTMLAnchorElement>('#mobile-navigation a')?.focus()
    const outside = (event: Event) => {
      if (event.target instanceof Node && !header.current?.contains(event.target)) close()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [open])

  const links = <>
    {navItems.map(([to, label]) => <NavLink key={to} to={to} onClick={close}>{label}</NavLink>)}
    <NavLink to="/tailor-made" onClick={close}>Tailor your journey <ArrowUpRight size={16} aria-hidden="true" /></NavLink>
  </>
  return <header ref={header} className="island-header" onKeyDown={event => {
    if (event.key === 'Escape' && open) {
      close()
      toggle.current?.focus()
    }
  }}>
    <Link to="/" onClick={close} aria-label="Ceynature Tours home">
      <img src={primaryLogo} width={810} height={458} alt="Ceynature Tours - Sri Lanka Private Journeys" />
    </Link>
    <nav className="hidden lg:flex" aria-label="Primary navigation">{links}</nav>
    <button type="button" ref={toggle} className="grid lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'}
      aria-expanded={open} aria-controls="mobile-navigation" onClick={() => setOpen(value => !value)}>
      {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
    </button>
    <nav id="mobile-navigation" hidden={!open} aria-label="Mobile navigation">{links}</nav>
  </header>
}

function FooterLinks({ title, links }: { title: string; links: string[][] }) {
  return <nav aria-label={title}><h2 className="eyebrow">{title}</h2>
    {links.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}
  </nav>
}

function Footer() {
  return <footer className="island-footer">
    <Container className="footer-columns">
      <div>
        <Link to="/" aria-label="Ceynature Tours home">
          <img src={lightLogo} width={580} height={238} alt="Ceynature Tours - Sri Lanka Private Journeys" />
        </Link>
        <p className="font-display">Breathe Deep.<br /><em>Discover Sri Lanka.</em></p>
        <p>Sri Lanka Private Journeys</p>
      </div>
      <FooterLinks title="Explore" links={explore} />
      <FooterLinks title="Information" links={information} />
    </Container>
    <Container><div className="footer-note">
      <span>Copyright {new Date().getFullYear()} Ceynature Tours</span>
      <span>Prelaunch · Owner review required before publication</span>
    </div></Container>
  </footer>
}

export function SiteLayout() {
  const { pathname, hash } = useLocation()
  const navigation = useNavigationType()
  const main = useRef<HTMLElement>(null)
  useEffect(() => {
    if (navigation !== 'POP' && !hash) {
      window.scrollTo({ top: 0, behavior: 'instant' })
      main.current?.focus({ preventScroll: true })
    }
  }, [pathname, hash, navigation])

  return <div className="travel-site min-h-screen bg-ivory text-forest">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <div className="preview-banner">Prelaunch preview · Demonstration content only · No bookings or payments</div>
    <FloatingHeader key={pathname} />
    <main id="main-content" ref={main} tabIndex={-1}><Outlet /></main>
    <Footer />
  </div>
}
