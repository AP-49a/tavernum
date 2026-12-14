import { ArrowRight, Asterisk } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'

export function Brand({ iconOnly = false }: { iconOnly?: boolean }) {
  return <span className="brand"><span className="brand-mark"><Asterisk size={24} strokeWidth={3} /></span>{!iconOnly && <span>Tavernum<span className="brand-dot">.</span></span>}</span>
}

export function Cta({ children = 'Get started', to, reloadDocument = false }: { children?: ReactNode; to: string; reloadDocument?: boolean }) {
  return <Link className="button button-primary" to={to} reloadDocument={reloadDocument}>{children}<ArrowRight size={17} aria-hidden="true" /></Link>
}

export function Reveal({ children, className = '' }: { children: ReactNode; className?: string }) {
  const reduceMotion = useReducedMotion()
  if (reduceMotion) return <div className={className}>{children}</div>
  return <motion.div className={className} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.12 }} transition={{ duration: 0.45 }}>{children}</motion.div>
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="eyebrow"><span aria-hidden="true" />{children}</p>
}
