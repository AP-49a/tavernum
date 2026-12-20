import { useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowDown, ArrowDownRight, ArrowLeftRight, ArrowRight, ArrowUpRight, Building2, CalendarDays, ChartNoAxesCombined,
  Check, ClipboardCheck, Clock3, Coffee, Dumbbell, GraduationCap, Layers3, Palette, Store, Users, Wallet,
} from 'lucide-react'
import { ApprovedNotice, AttendanceChart, Dashboard, Directory, Leave, Payroll, Schedule, views } from '@tavernum/ui/dashboard'
import type { View } from '@tavernum/ui/dashboard'
import { Brand, Eyebrow, Reveal } from '@tavernum/ui/components'
import { plans } from '@tavernum/ui/demo-plans'
import { AccountCta } from '../components/AccountCta'
import { faq } from '../data/marketing'

const featureIds = ['people', 'attendance', 'scheduling', 'leave', 'payroll', 'insights']
const easeInOut: [number, number, number, number] = [0.42, 0, 0.22, 1]

const features = [
  { title: 'Employee management', description: 'Profiles, departments and important records, all in one directory.', icon: Users, visual: <Directory compact /> },
  { title: 'Attendance tracking', description: 'See who’s in, who’s out and how working hours add up.', icon: Clock3, visual: <div className="widget"><div className="widget-head"><strong>Attendance this week</strong><span className="pill">42 present</span></div><AttendanceChart compact /></div> },
  { title: 'Shift scheduling', description: 'Build weekly schedules and keep everyone on the same page.', icon: CalendarDays, visual: <Schedule compact /> },
  { title: 'Leave management', description: 'Review time-off requests and record decisions in one place.', icon: ClipboardCheck, visual: <Leave interactive /> },
  { title: 'Payroll management', description: 'Review salary breakdowns and keep payroll records organized.', icon: Wallet, visual: <Payroll compact /> },
  { title: 'Workforce insights', description: 'Spot patterns in attendance and see how your team’s week is shaping up.', icon: ChartNoAxesCombined, visual: <div className="widget"><div className="widget-head"><strong>Attendance trend</strong><ArrowUpRight size={15} /></div><AttendanceChart compact insight /></div> },
]

const industries = [
  { title: 'Retail stores', icon: Store, detail: 'Coordinate opening and closing shifts, see who’s on the floor and keep staff records by department.', example: 'Example team · Store managers, floor staff and cashiers' },
  { title: 'Restaurants & cafés', icon: Coffee, detail: 'Plan front-of-house and kitchen coverage, handle time-off requests and review attendance before payroll.', example: 'Example team · Kitchen, service and shift leads' },
  { title: 'Coaching institutions', icon: GraduationCap, detail: 'Organize instructors and support staff by department and schedule teams around class timetables.', example: 'Example team · Instructors, coordinators and reception' },
  { title: 'Gyms & fitness centres', icon: Dumbbell, detail: 'Schedule trainers and reception coverage across early mornings, evenings and weekends.', example: 'Example team · Trainers, front desk and supervisors' },
  { title: 'Creative agencies', icon: Palette, detail: 'Keep team records together, review leave requests and plan coverage across project teams.', example: 'Example team · Design, production and accounts' },
  { title: 'Small & medium enterprises', icon: Building2, detail: 'Give managers a single workspace for team records, department schedules and payroll summaries.', example: 'Example team · Operations, people and finance' },
]

const steps = [
  ['Create your workspace', 'Register your business and configure your organization.'],
  ['Bring your team together', 'Add employees, assign roles and organize departments.'],
  ['Manage everything', 'Track attendance, schedule shifts and manage daily workforce operations.'],
]

function Hero() {
  const reduceMotion = useReducedMotion()
  return <section className="hero" id="top" aria-labelledby="hero-title">
    <div className="wrap hero-grid">
      <div className="hero-copy">
        <motion.div initial={reduceMotion ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: easeInOut }}><Eyebrow>The smarter way to manage your workforce</Eyebrow></motion.div>
        <motion.h1 id="hero-title" initial={reduceMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06, duration: 0.44, ease: easeInOut }}>Your people.<br />Your operations.<br /><em>One place.</em></motion.h1>
        <motion.div initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.17, duration: 0.36, ease: easeInOut }}>
          <p className="hero-description">Manage your employees, track attendance, organize shifts and simplify payroll — all from one unified workspace.</p>
          <div className="hero-actions"><AccountCta /><Link className="button button-outline" to="/#platform">Explore platform <ArrowDownRight size={17} /></Link></div>
        </motion.div>
      </div>
      <motion.div className="hero-stage" initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.19, duration: 0.48, ease: easeInOut }}>
        <div className="stage-caption"><span /><b>THE TAVERNUM WORKSPACE</b></div>
        <div className="hero-dashboard"><Dashboard compact /></div>
        <ApprovedNotice />
      </motion.div>
    </div>
    <div className="wrap capability-rail" aria-label="Workspace capabilities">
      <span className="rail-title">ONE CONNECTED<br />WORKSPACE</span>
      {[['People', Users], ['Attendance', Clock3], ['Scheduling', CalendarDays], ['Payroll', Wallet], ['Insights', ChartNoAxesCombined]].map(([label, Item]) => {
        const Icon = Item as typeof Users
        return <a href={'#feature-' + String(label).toLowerCase()} key={label as string}><Icon size={19} />{label as string}</a>
      })}
    </div>
  </section>
}

function Problem() {
  const fragments = [['Scattered employee records', Users], ['Manual attendance registers', Clock3], ['Unorganized shift schedules', CalendarDays], ['Complicated salary calculations', Wallet], ['Disconnected management tools', Layers3]] as const
  return <section className="problem section" id="about"><div className="wrap problem-layout">
    <Reveal><Eyebrow>Why Tavernum</Eyebrow><h2>Managing people shouldn’t be complicated.</h2><p className="section-description">When people operations live across spreadsheets, paper registers and messages, even routine questions take time to answer.</p><a className="text-link" href="#product">See how it fits together <ArrowRight size={17} /></a></Reveal>
    <Reveal className="problem-diagram"><div className="fragments">{fragments.map(([label, Icon]) => <div key={label}><Icon size={17} />{label}</div>)}</div><div className="connector" aria-hidden="true"><ArrowRight size={20} /></div><div className="unified"><Brand iconOnly /><b>One workspace</b><span>Where work comes together.</span></div></Reveal>
  </div></section>
}

function Features() {
  return <section className="section features" id="product"><div className="wrap">
    <Reveal className="section-intro"><div><Eyebrow>The toolkit</Eyebrow><h2>Everything your workforce needs. <em>Nothing it doesn’t.</em></h2></div><p className="section-description">From the first check-in to the end of the pay period, see how each part of your work fits together.</p></Reveal>
    <div className="bento">{features.map(({ title, description, icon: Icon, visual }, index) => <Reveal key={title} className={'feature feature-' + index}><article id={'feature-' + featureIds[index]}><div className="feature-copy"><Icon size={21} /><div><h3>{title}</h3><p>{description}</p></div></div><div className="feature-visual">{visual}</div></article></Reveal>)}</div>
  </div></section>
}

function keyboardTab<T>(event: KeyboardEvent<HTMLButtonElement>, items: readonly T[], current: T, select: (item: T) => void) {
  const index = items.indexOf(current)
  const keys: Record<string, number> = { ArrowRight: (index + 1) % items.length, ArrowLeft: (index - 1 + items.length) % items.length, Home: 0, End: items.length - 1 }
  const next = keys[event.key]
  if (next === undefined) return
  event.preventDefault()
  select(items[next])
  event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
}

function ProductExperience() {
  const [view, setView] = useState<View>('Overview')
  return <section className="section product-experience" id="platform"><div className="wrap">
    <Reveal className="center-intro"><Eyebrow>Explore the workspace</Eyebrow><h2>Meet your new workforce<br className="desktop-break" /> command centre.</h2><p className="section-description">Explore a sample workspace to see how Tavernum brings daily operations together.</p></Reveal>
    <div className="product-tabs" role="tablist" aria-label="Product preview">
      {views.map(item => <button type="button" key={item} role="tab" id={'product-tab-' + item} aria-selected={item === view} aria-controls="preview-panel" tabIndex={item === view ? 0 : -1} onClick={() => setView(item)} onKeyDown={event => keyboardTab(event, views, view, setView)}>
        <span className="product-tab-text">{item}</span>
      </button>)}
    </div>
    <div className="experience-screen" id="preview-panel" role="tabpanel" aria-labelledby={'product-tab-' + view}><Dashboard view={view} onViewChange={setView} /></div>
  </div></section>
}

function HowItWorks() {
  return <section className="section how" id="setup"><div className="wrap">
    <Reveal><Eyebrow>Getting started</Eyebrow><h2>From setup to streamlined operations.</h2></Reveal>
    <ol className="steps">{steps.map(([title, description], index) => <li key={title}><Reveal><span className="step-index">0{index + 1}</span><h3>{title}</h3><p>{description}</p></Reveal></li>)}</ol>
  </div></section>
}

function Solutions() {
  const reduceMotion = useReducedMotion()
  const [selected, setSelected] = useState(0)
  const { title, icon: Icon, detail, example } = industries[selected]
  return <section className="section solutions" id="solutions"><div className="wrap">
    <Reveal className="section-intro"><div><Eyebrow>Who it’s for</Eyebrow><h2>Built for businesses that keep the world moving.</h2></div><p className="section-description">Explore how Tavernum could fit the way your team works.</p></Reveal>
    <div className="solutions-layout">
      <div className="industry-grid" aria-label="Industry use cases">{industries.map(({ title: name, icon: Item }, index) => <button key={name} aria-pressed={selected === index} aria-controls="industry-detail" onClick={() => setSelected(index)}><Item size={22} /><span>{name}</span><ArrowUpRight size={16} /></button>)}</div>
      <div className="industry-detail" id="industry-detail" aria-live="polite">
        <div key={title}>
          <motion.div className="industry-icon" initial={reduceMotion ? false : { x: -9, y: 5, rotate: -9 }} animate={reduceMotion ? undefined : { x: [-9, -5, 0], y: [5, -5, 0], rotate: [-9, 4, 0] }} transition={{ duration: 0.28, ease: easeInOut }}><Icon size={28} /></motion.div>
          <h3>{title}</h3><p>{detail}</p><small>{example}</small>
        </div>
      </div>
    </div>
  </div></section>
}

function Pricing() {
  const reduceMotion = useReducedMotion()
  const [annual, setAnnual] = useState(false)
  const format = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
  return <section className="section pricing" id="pricing"><div className="wrap">
    <Reveal className="center-intro"><Eyebrow>Pricing</Eyebrow><h2>Simple pricing. Powerful possibilities.</h2><p className="section-description">Illustrative plans and prices. Final pricing is still to be confirmed.</p></Reveal>
    <div className="billing" role="group" aria-label="Billing interval"><button type="button" aria-pressed={!annual} onClick={() => setAnnual(false)}>Monthly</button><button type="button" aria-pressed={annual} onClick={() => setAnnual(true)}>Annual</button></div>
    <div className="plans">{plans.map(plan => <article className={'plan ' + (plan.name === 'Growth' ? 'plan-featured' : '')} key={plan.name}>
      <h3>{plan.name}</h3><p>{plan.description}</p>
      <div className="price"><motion.strong key={annual ? 'annual' : 'monthly'} initial={reduceMotion ? false : { y: 4 }} animate={{ y: 0 }} transition={{ duration: 0.16, ease: 'easeOut' }}>{format.format(annual ? plan.annual : plan.monthly)}</motion.strong><span> / month</span></div>
      <small>{annual ? format.format(plan.annual * 12) + ' billed annually' : 'Billed monthly'} · Illustrative</small>
      <AccountCta plan={plan.name}>Choose {plan.name}</AccountCta>
      <ul>{plan.features.map(feature => <li key={feature}><Check size={16} />{feature}</li>)}</ul>
    </article>)}</div>
  </div></section>
}

function Faq() {
  const [open, setOpen] = useState<number | null>(0)
  return <section className="section faq" id="faq"><div className="wrap faq-layout">
    <Reveal><Eyebrow>FAQ</Eyebrow><h2>Frequently asked questions.</h2></Reveal>
    <div>{faq.map(([question, answer], index) => <div className="faq-item" key={question}>
      <h3 className="faq-question"><span id={'question-' + index}>{question}</span><button type="button" aria-labelledby={'question-' + index} aria-expanded={open === index} aria-controls={'answer-' + index} onClick={() => setOpen(open === index ? null : index)}><span className="faq-toggle-icon" aria-hidden="true" /></button></h3>
      <div id={'answer-' + index} role="region" aria-labelledby={'question-' + index} hidden={open !== index}><div className="faq-answer"><p>{answer}</p></div></div>
    </div>)}</div>
  </div></section>
}

export default function Home() {
  return <>
    <Hero /><Problem /><Features /><ProductExperience /><HowItWorks /><Solutions /><Pricing /><Faq />
    <section className="final-section"><div className="wrap"><div className="final-cta"><div className="cta-geometry" aria-hidden="true"><ArrowLeftRight /></div><Reveal><Eyebrow>Where work comes together</Eyebrow><h2>Bring your workforce together.</h2><p>Spend less time managing operations and more time growing your business.</p><AccountCta>Get started with Tavernum</AccountCta></Reveal><a href="#top" aria-label="Back to top" className="back-top"><ArrowDown size={20} /></a></div></div></section>
  </>
}
