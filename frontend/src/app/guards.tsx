import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom'
import type { ReactNode } from 'react'
import { Empty, Feedback, Loading } from '../components/ui'
import { messageFor } from '../services/api-client'
import { useSession } from '../services/queries'
import type { Membership, Session } from '../services/contracts'
import { membershipHome } from '../utils/permissions'

export function sessionHome(session: Session) {
  if (session.platformAdmin) return '/admin/dashboard'
  return session.memberships.length === 1 ? membershipHome(session.memberships[0]) : '/select-workspace'
}

export function PageMessage({
  title,
  detail,
  to = '/select-workspace',
  action = 'Choose a workspace',
}: {
  title: string
  detail: string
  to?: string
  action?: string
}) {
  return (
    <div className="app-message">
      <Empty
        title={title}
        detail={detail}
        action={
          <Link className="app-button" to={to}>
            {action}
          </Link>
        }
      />
    </div>
  )
}

export function GuestGuard({ children }: { children: ReactNode }) {
  const session = useSession()
  if (session.data) return <Navigate to={sessionHome(session.data)} replace />
  return children
}

export function AuthGuard({ children }: { children: (session: Session) => ReactNode }) {
  const query = useSession()
  const location = useLocation()
  if (query.isPending) return <Loading />
  if (query.isError)
    return (
      <div className="app-message">
        <Feedback error>{messageFor(query.error)}</Feedback>
        <button type="button" className="app-button secondary" onClick={() => void query.refetch()}>
          Retry
        </button>
        <Link to="/login" className="app-link">
          Go to sign in
        </Link>
      </div>
    )
  if (!query.data) return <Navigate to="/login" replace state={{ expired: location.pathname !== '/' }} />
  return children(query.data)
}

export function MembershipGuard({
  portal,
  children,
}: {
  portal: 'workspace' | 'employee' | 'onboarding'
  children: (member: Membership) => ReactNode
}) {
  const { organizationId } = useParams()
  const [params] = useSearchParams()
  const id = portal === 'employee' ? params.get('organization') : organizationId
  return (
    <AuthGuard>
      {(session) => {
        const member = id
          ? session.memberships.find((item) => item.organizationId === id)
          : session.memberships.length === 1
            ? session.memberships[0]
            : undefined
        if (!member && !id) return <Navigate to="/select-workspace" replace />
        if (!member)
          return (
            <PageMessage
              title="Workspace access denied"
              detail="Your account does not have a membership in this workspace."
            />
          )
        if (portal === 'onboarding') {
          if (member.onboarded) return <Navigate to={membershipHome(member)} replace />
          if (member.role !== 'owner')
            return (
              <PageMessage
                title="Setup unavailable"
                detail="Only the workspace owner can complete setup."
              />
            )
        } else {
          if (!member.onboarded) return <Navigate to={membershipHome(member)} replace />
          if ((portal === 'employee') !== (member.role === 'employee'))
            return (
              <PageMessage
                title="This area isn’t available for your role"
                detail="Switch to a workspace or portal assigned to your account."
                to={membershipHome(member)}
                action="Open your workspace"
              />
            )
        }
        return children(member)
      }}
    </AuthGuard>
  )
}
