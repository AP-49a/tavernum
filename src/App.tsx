import { useEffect, useState } from 'react'
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { MotionConfig } from 'framer-motion'
import { Brand, Cta, Eyebrow } from './components/Shared'
import Home from './pages/Home'
import Auth from './pages/Auth'

const navigation = [['Product', '/#product'], ['Solutions', '/#solutions'], ['Pricing', '/#pricing'], ['About', '/#about']]

function Navigation() {
  const { pathname, hash } = useLocation()
  const [menu, setMenu] = useState(false)
  const [scrolled, setScrolled] = useState(() => window.scrollY > 8)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  useEffect(() => { setMenu(false) }, [pathname, hash])
  return <header className={'site-header ' + (scrolled ? 'header-scrolled' : '')}>
    <div className="wrap nav-layout">
      <Link to="/" aria-label="Tavernum home" onClick={() => setMenu(false)}><Brand /></Link>
      <nav id="main-nav" className={menu ? 'nav-links nav-open' : 'nav-links'} aria-label="Main" onKeyDown={event => { if (event.key === 'Escape') { setMenu(false); document.getElementById('mobile-menu')?.focus() } }}>
        {navigation.map(([label, href]) => <Link to={href} key={label} onClick={() => setMenu(false)}>{label}</Link>)}
        <div className="mobile-actions"><Link to="/login">Log in</Link><Cta /></div>
      </nav>
      <div className="nav-actions"><Link to="/login">Log in</Link><Cta /></div>
      <button className="menu-toggle" id="mobile-menu" type="button" aria-label={menu ? 'Close menu' : 'Open menu'} aria-expanded={menu} aria-controls="main-nav" onClick={() => setMenu(!menu)}>{menu ? <X size={23} /> : <Menu size={23} />}</button>
    </div>
  </header>
}

const footerGroups = [
  { title: 'Product', links: [['Features', '/#product'], ['Product tour', '/#platform'], ['Pricing', '/#pricing']] },
  { title: 'Solutions', links: [['Industries', '/#solutions'], ['Getting started', '/#setup']] },
  { title: 'Company', links: [['About Tavernum', '/#about'], ['Contact', '/contact']] },
  { title: 'Resources', links: [['FAQs', '/#faq'], ['Privacy policy', '/privacy'], ['Terms of service', '/terms']] },
]

function Footer() {
  return <footer className="site-footer"><div className="wrap">
    <div className="footer-grid"><div><Link to="/" aria-label="Tavernum home"><Brand /></Link><p>Workforce management for businesses that bring people together.</p></div>
    {footerGroups.map(group => <div key={group.title}><h2>{group.title}</h2>{group.links.map(([label, to]) => <Link key={to} to={to}>{label}</Link>)}</div>)}</div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} Tavernum</span><span>Where work comes together. <ArrowUpRight size={13} /></span></div>
  </div></footer>
}

const information = {
  '/contact': ['Contact', 'Contact Tavernum.', 'A public contact channel will be available when the service launches. For now, the product tour and FAQs cover the sample workspace and illustrative plans.'],
  '/privacy': ['Privacy', 'Privacy policy for this preview.', 'The demo forms use entries in the current page to show how the interface works. Business registration passes the workspace name to the next setup screen in browser history state. Forms do not send entries to a Tavernum server. Use sample information when exploring.'],
  '/terms': ['Terms', 'Terms of service for this preview.', 'Tavernum is provided here as an interactive product preview. Workspace records and pricing are illustrative. The preview does not activate an account, process payments or run payroll.'],
} as const

function Information({ page }: { page?: keyof typeof information }) {
  const [label, title, copy] = page ? information[page] : ['404', 'This page couldn’t be found.', 'Return to the Tavernum homepage to keep exploring.']
  return <section className="section info-page"><div className="wrap"><Eyebrow>{label}</Eyebrow><h1>{title}</h1><p>{copy}</p><Cta to={page === '/contact' ? '/#faq' : '/'}>{page === '/contact' ? 'Read the FAQs' : 'Back to Tavernum'}</Cta></div></section>
}

function RouteEffects() {
  const { pathname, hash, key } = useLocation()
  useEffect(() => {
    const labels: Record<string, string> = { '/login': 'Log in', '/register': 'Register', '/forgot-password': 'Reset password', '/onboarding': 'Workspace setup', '/contact': 'Contact', '/privacy': 'Privacy policy', '/terms': 'Terms of service' }
    document.title = pathname === '/' ? 'Tavernum — Where work comes together' : (labels[pathname] ?? 'Page not found') + ' | Tavernum'
  }, [pathname])
  useEffect(() => {
    if (!hash) { window.scrollTo({ top: 0, behavior: 'instant' }); return }
    const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView())
    return () => cancelAnimationFrame(frame)
  }, [pathname, hash, key])
  return null
}

function AppRoutes() {
  const { pathname } = useLocation()
  const isAuth = ['/login', '/register', '/forgot-password', '/onboarding'].includes(pathname)
  return <>
    <a className="skip-link" href="#main-content">Skip to content</a><RouteEffects />
    {!isAuth && <Navigation />}
    <main id="main-content" tabIndex={-1}><Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Auth key="login" mode="login" />} />
      <Route path="/register" element={<Auth key="register" mode="register" />} />
      <Route path="/forgot-password" element={<Auth key="forgot" mode="forgot" />} />
      <Route path="/onboarding" element={<Auth key="onboarding" mode="onboarding" />} />
      {(Object.keys(information) as (keyof typeof information)[]).map(page => <Route key={page} path={page} element={<Information page={page} />} />)}
      <Route path="*" element={<Information />} />
    </Routes></main>
    {!isAuth && <Footer />}
  </>
}

export default function App() {
  return <BrowserRouter><MotionConfig reducedMotion="user"><AppRoutes /></MotionConfig></BrowserRouter>
}
