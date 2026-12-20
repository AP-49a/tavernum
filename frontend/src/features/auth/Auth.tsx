import { useEffect, useRef, useState } from 'react'
import { ArrowRight, CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { Eyebrow } from '@tavernum/ui/components'
import { plans } from '@tavernum/ui/demo-plans'
import { AuthLayout } from '../../layouts/AuthLayout'
import { Feedback } from '../../components/ui'
import { useAccountAction } from '../../services/queries'
import { api, messageFor } from '../../services/api-client'
import { sessionHome } from '../../app/guards'
import { authSchema, type AuthMode } from './schema'
import { demoEnabled } from '../../services/mode'
import { membershipHome } from '../../utils/permissions'

type Field = { name: string; label: string; type?: string; autocomplete?: string; options?: string[] }
const email: Field = { name: 'email', label: 'Work email', type: 'email', autocomplete: 'email' }
const password: Field = {
  name: 'password',
  label: 'Password',
  type: 'password',
  autocomplete: 'new-password',
}
const content: Record<
  AuthMode,
  { title: string; description: string; action: string; fields: Field[] }
> = {
  login: {
    title: 'Welcome back.',
    description: 'Sign in to your Tavernum workspace.',
    action: 'Log in',
    fields: [email, { ...password, autocomplete: 'current-password' }],
  },
  register: {
    title: 'Create your workspace.',
    description: 'Start with the basics about you and your business.',
    action: 'Continue to setup',
    fields: [
      { name: 'name', label: 'Full name', autocomplete: 'name' },
      { name: 'business', label: 'Business name', autocomplete: 'organization' },
      email,
      password,
      {
        name: 'size',
        label: 'Company size',
        options: ['1–15 employees', '16–50 employees', '51–150 employees', '151+ employees'],
      },
      {
        name: 'industry',
        label: 'Industry',
        options: [
          'Retail',
          'Food & hospitality',
          'Education & coaching',
          'Fitness & wellness',
          'Creative services',
          'Other',
        ],
      },
    ],
  },
  'forgot-password': {
    title: 'Reset your password.',
    description: 'Enter the work email linked to your account.',
    action: 'Request password reset',
    fields: [email],
  },
  'reset-password': {
    title: 'Set a new password.',
    description: 'Choose a password for your account.',
    action: 'Set password',
    fields: [password],
  },
  'verify-email': {
    title: 'Verify your email.',
    description: 'Confirm the email address attached to your Tavernum account.',
    action: 'Verify email',
    fields: [],
  },
  invite: {
    title: 'Join your team.',
    description: 'Review your invitation to a Tavernum workspace.',
    action: 'Review invitation',
    fields: [],
  },
}

const demoRoles = [
  ['Workspace owner', 'owner'],
  ['Manager', 'manager'],
  ['Employee', 'employee'],
  ['Platform admin', 'admin'],
]

export default function Auth({ mode }: { mode: AuthMode }) {
  const { title, description, action, fields: defaultFields } = content[mode]
  const [visible, setVisible] = useState(false)
  const done = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const { token: inviteToken } = useParams()
  const token = inviteToken ?? (mode === 'invite' ? location.hash.slice(1) : params.get('token')) ?? ''
  const liveInvite = !demoEnabled && mode === 'invite'
  const validInvite = /^[A-Za-z0-9_-]{43}$/.test(token)
  const preview = useQuery({
    queryKey: ['invitation-preview', token],
    queryFn: ({ signal }) =>
      api<{ email: string; organization: string; existingAccount: boolean }>('/auth/invite/preview', {
        method: 'POST',
        body: { token },
        signal,
      }),
    enabled: liveInvite && validInvite,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  const fields = liveInvite
    ? [
        {
          ...password,
          label: preview.data?.existingAccount ? 'Current Tavernum password' : 'Create a password',
          autocomplete: preview.data?.existingAccount ? 'current-password' : 'new-password',
        },
      ]
    : defaultFields
  const plan = plans.find((item) => item.name === params.get('plan'))
  const mutation = useAccountAction('/auth/' + mode)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Record<string, string>>({
    resolver: zodResolver(authSchema(mode, liveInvite)),
    defaultValues: Object.fromEntries(fields.map((field) => [field.name, ''])),
  })
  const requiresToken = ['reset-password', 'verify-email', 'invite'].includes(mode)

  useEffect(() => {
    document.title = title + ' | Tavernum'
  }, [title])
  useEffect(() => {
    if (mutation.data?.message) done.current?.focus()
  }, [mutation.data])

  function submit(input: Record<string, string>) {
    if (mutation.isPending) return
    mutation.mutate(
      {
        ...input,
        ...(input.email ? { email: input.email.trim() } : {}),
        ...(requiresToken ? { token } : {}),
      },
      {
        onSuccess: (result) => {
          if (result.session) {
            const invited = result.session.memberships.find(
              (member) => member.organizationId === result.organizationId,
            )
            navigate(invited ? membershipHome(invited) : sessionHome(result.session), { replace: true })
          }
        },
      },
    )
  }

  return (
    <AuthLayout backTo={mode !== 'login' && mode !== 'register' ? '/login' : undefined}>
      <Eyebrow>{mode === 'register' ? 'Create a business workspace' : 'Tavernum workspace'}</Eyebrow>
      <h1>{title}</h1>
      <p>{description}</p>
      {liveInvite && preview.data && (
        <p className="form-note">
          {preview.data.organization} invited <strong>{preview.data.email}</strong> to join.
        </p>
      )}
      {demoEnabled && <p className="form-note">Development demo. Use sample details.</p>}
      {mode === 'login' && Boolean((location.state as { expired?: boolean } | null)?.expired) && (
        <p className="form-note" role="status">
          Sign in to open the requested workspace.
        </p>
      )}
      {plan && mode === 'register' && (
        <p className="form-note">Selected plan · {plan.name} (illustrative)</p>
      )}
      {!demoEnabled && mode !== 'login' && mode !== 'register' && !liveInvite ? (
        <Feedback>Email recovery is available in the development demo.</Feedback>
      ) : mutation.data?.message ? (
        <div className="form-success" tabIndex={-1} role="status" ref={done}>
          <CheckCircle2 size={26} />
          <h2>{mutation.data.message}</h2>
          <Link className="button button-primary" to="/login">
            Back to log in
          </Link>
          {mode === 'forgot-password' && demoEnabled && (
            <Link className="text-link" to="/reset-password?token=demo-token">
              Open demo reset link
            </Link>
          )}
        </div>
      ) : requiresToken && !token ? (
        <Feedback error>This link is missing its token. Request a new link to continue.</Feedback>
      ) : liveInvite && !validInvite ? (
        <Feedback error>
          This invitation link is invalid. Ask your workspace owner for a new link.
        </Feedback>
      ) : liveInvite && preview.isError ? (
        <Feedback error>{messageFor(preview.error)}</Feedback>
      ) : liveInvite && !preview.data ? (
        <p role="status">Checking your invitation…</p>
      ) : (
        <form noValidate onSubmit={handleSubmit(submit)}>
          <div className={'form-fields ' + (mode === 'register' ? 'form-fields-register' : '')}>
            {fields.map((field) => {
              const id = 'auth-' + field.name
              const error = errors[field.name]?.message
              const attributes = {
                id,
                required: true,
                'aria-invalid': Boolean(error),
                'aria-describedby': error ? id + '-error' : undefined,
                ...register(field.name),
              }
              return (
                <div className="field" key={field.name}>
                  <label htmlFor={id}>{field.label}</label>
                  {field.options ? (
                    <select {...attributes}>
                      <option value="" disabled>
                        Select an option
                      </option>
                      {field.options.map((option) => (
                        <option key={option}>{option}</option>
                      ))}
                    </select>
                  ) : (
                    <div
                      className={'field-input ' + (field.type === 'password' ? 'password-field' : '')}
                    >
                      <input
                        {...attributes}
                        maxLength={field.type === 'password' ? 128 : 254}
                        autoComplete={field.autocomplete}
                        type={field.type === 'password' && visible ? 'text' : (field.type ?? 'text')}
                      />
                      {field.type === 'password' && (
                        <button
                          className="password-toggle"
                          type="button"
                          aria-label={visible ? 'Hide password' : 'Show password'}
                          onClick={() => setVisible(!visible)}
                        >
                          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                        </button>
                      )}
                    </div>
                  )}
                  {error && (
                    <small id={id + '-error'} className="field-error">
                      {error}
                    </small>
                  )}
                </div>
              )
            })}
          </div>
          {mode === 'login' && demoEnabled && (
            <Link className="form-forgot" to="/forgot-password">
              Forgot password?
            </Link>
          )}
          {mutation.error && <Feedback error>{messageFor(mutation.error)}</Feedback>}
          <button
            type="submit"
            className="button button-primary form-submit"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? 'Please wait…' : liveInvite ? 'Accept invitation' : action}
            <ArrowRight size={17} />
          </button>
        </form>
      )}
      {mode === 'login' && (
        <p className="auth-switch">
          New to Tavernum? <Link to="/register">Create a workspace</Link>
        </p>
      )}
      {mode === 'register' && (
        <p className="auth-switch">
          Already have a workspace? <Link to="/login">Log in</Link>
        </p>
      )}
      {demoEnabled && mode === 'login' && (
        <div className="demo-roles">
          <strong>Try a demo account</strong>
          <div>
            {demoRoles.map(([label, role]) => (
              <button
                type="button"
                className="app-button secondary small"
                key={role}
                disabled={mutation.isPending}
                onClick={() => submit({ email: role + '@tavernum.test', password: 'Demo12345!' })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
    </AuthLayout>
  )
}
