import { ArrowRight } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { useId, type ReactNode } from 'react'
import logo from '../assets/tavernum-logo.png'

export function Brand({ iconOnly = false }: { iconOnly?: boolean }) {
  const artworkFilter = useId()
  return (
    <svg className={iconOnly ? 'brand brand-icon' : 'brand'} viewBox={iconOnly ? '0 0 35 35' : '0 0 155 35'} role="img" aria-label="Tavernum">
      <defs>
        {/* Use the artwork's forest color and derive opacity from its ivory background. */}
        <filter id={artworkFilter} colorInterpolationFilters="sRGB">
          <feColorMatrix values="0 0 0 0 .12157  0 0 0 0 .25098  0 0 0 0 .21569  -1.18605 0 0 0 1.14419" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>
      <g filter={`url(#${artworkFilter})`}>
        <svg width="35" height="35" viewBox="320 252 442 398" overflow="hidden">
          <image href={logo} width="1080" height="1080" />
        </svg>
        {!iconOnly && (
          <svg x="43" width="112" height="35" viewBox="187 708 694 107" overflow="hidden">
            <image href={logo} width="1080" height="1080" />
          </svg>
        )}
      </g>
    </svg>
  )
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
