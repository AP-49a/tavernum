import type { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Brand, Eyebrow } from '@tavernum/ui/components'
import { Dashboard } from '@tavernum/ui/dashboard'
import { marketingUrl } from '../marketing-links'

export function AuthLayout({
  children,
  backTo,
  backLabel = 'Back to log in',
}: {
  children: ReactNode
  backTo?: string
  backLabel?: string
}) {
  return (
    <div className="auth-layout">
      <section className="auth-main">
        <a className="auth-brand" href={marketingUrl('/')} aria-label="Tavernum home">
          <Brand />
        </a>
        <div className="auth-content">
          {backTo ? (
            <Link className="text-link auth-back" to={backTo}>
              <ArrowLeft size={15} />
              {backLabel}
            </Link>
          ) : (
            <a className="text-link auth-back" href={marketingUrl('/')}>
              <ArrowLeft size={15} />
              Back to Tavernum
            </a>
          )}
          {children}
        </div>
      </section>
      <aside className="auth-visual">
        <div>
          <Eyebrow>The Tavernum workspace</Eyebrow>
          <h2>
            Where work
            <br />
            comes together.
          </h2>
          <p>People, schedules and payroll in one view.</p>
          <Dashboard compact />
        </div>
      </aside>
    </div>
  )
}
