import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Dashboard } from '@tavernum/ui/dashboard'
import { Brand, Cta, Eyebrow } from '@tavernum/ui/components'
import { plans } from '@tavernum/ui/demo-plans'
import { marketingUrl } from '../../marketing-links'

type Mode = 'login' | 'register' | 'forgot' | 'onboarding'
type Field = { name: string; label: string; type?: string; autocomplete?: string; options?: string[] }
const email: Field = { name: 'email', label: 'Work email', type: 'email', autocomplete: 'email' }
const size: Field = { name: 'size', label: 'Company size', options: ['1–15 employees', '16–50 employees', '51–150 employees', '151+ employees'] }
const industry: Field = { name: 'industry', label: 'Industry', options: ['Retail', 'Food & hospitality', 'Education & coaching', 'Fitness & wellness', 'Creative services', 'Other'] }

const content: Record<Mode, { title: string; description: string; action: string; fields: Field[] }> = {
  login: { title: 'Welcome back.', description: 'Explore the Tavernum sign-in experience.', action: 'Log in', fields: [email, { name: 'password', label: 'Password', type: 'password', autocomplete: 'current-password' }] },
  register: { title: 'Create your workspace.', description: 'Start with the basics about you and your business.', action: 'Continue to setup', fields: [{ name: 'name', label: 'Full name', autocomplete: 'name' }, { name: 'business', label: 'Business name', autocomplete: 'organization' }, email, { name: 'password', label: 'Password', type: 'password', autocomplete: 'new-password' }, size, industry] },
  forgot: { title: 'Reset your password.', description: 'Enter a work email to preview the password reset flow.', action: 'Preview reset request', fields: [email] },
  onboarding: { title: 'Set up your workspace.', description: 'Choose how you want to organize your team’s demo workspace.', action: 'Finish setup', fields: [{ name: 'business', label: 'Workspace name', autocomplete: 'organization' }, { name: 'department', label: 'First department' }, { name: 'week', label: 'Start of the workweek', options: ['Monday', 'Sunday', 'Saturday'] }] },
}

export default function Auth({ mode }: { mode: Mode }) {
  const { title, description, action, fields } = content[mode]
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [visible, setVisible] = useState(false)
  const [done, setDone] = useState(false)
  const doneRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const plan = plans.find(item => item.name === params.get('plan'))

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const next: Record<string, string> = {}
    for (const field of fields) {
      const value = String(data.get(field.name) ?? '')
      if (!value.trim()) next[field.name] = 'Enter or select ' + field.label.toLowerCase() + '.'
      else if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) next[field.name] = 'Enter a valid email address.'
      else if (mode === 'register' && field.name === 'password' && value.length < 8) next[field.name] = 'Use at least 8 characters.'
    }
    setErrors(next)
    const firstError = Object.keys(next)[0]
    if (firstError) {
      requestAnimationFrame(() => (form.elements.namedItem(firstError) as HTMLElement | null)?.focus())
      return
    }
    if (mode === 'register') {
      navigate('/onboarding', { state: { business: String(data.get('business')).trim() } })
      return
    }
    setDone(true)
    requestAnimationFrame(() => doneRef.current?.focus())
  }

  const business = (useLocation().state as { business?: string } | null)?.business ?? ''
  const result = mode === 'forgot' ? 'Reset request previewed' : mode === 'onboarding' ? 'Demo setup complete' : 'Sign-in preview complete'

  return <div className="auth-layout">
    <section className="auth-main">
      <a className="auth-brand" href={marketingUrl('/')} aria-label="Tavernum home"><Brand /></a>
      <div className="auth-content">
        <Link className="text-link auth-back" to={mode === 'forgot' ? '/login' : marketingUrl('/')} reloadDocument={mode !== 'forgot'}><ArrowLeft size={15} />{mode === 'forgot' ? 'Back to log in' : 'Back to Tavernum'}</Link>
        <Eyebrow>{mode === 'register' ? 'Step 1 of 2 · Your business' : mode === 'onboarding' ? 'Step 2 of 2 · Workspace setup' : 'Tavernum workspace'}</Eyebrow>
        <h1>{title}</h1><p>{description}</p>
        <p className="form-note">Demo only. Use sample details.</p>
        {plan && mode === 'register' && <p className="form-note">Selected plan · {plan.name} (illustrative)</p>}
        {done ? <div className="form-success" tabIndex={-1} role="status" ref={doneRef}><CheckCircle2 size={26} /><h2>{result}</h2><p>{mode === 'forgot' ? 'This demo did not send an email.' : 'Explore the sample workspace to see the tools available in this preview.'}</p><Cta to={mode === 'forgot' ? '/login' : marketingUrl('/#platform')} reloadDocument={mode !== 'forgot'}>{mode === 'forgot' ? 'Back to log in' : 'Explore the workspace'}</Cta></div> :
          <form noValidate onSubmit={submit}>
            <div className={'form-fields ' + (mode === 'register' ? 'form-fields-register' : '')}>
              {fields.map(field => {
                const id = 'auth-' + field.name
                const error = errors[field.name]
                const attributes = { id, name: field.name, required: true, 'aria-invalid': Boolean(error), 'aria-describedby': error ? id + '-error' : undefined, onChange: () => { if (error) setErrors(previous => ({ ...previous, [field.name]: '' })) } }
                return <div className="field" key={field.name}><label htmlFor={id}>{field.label}</label>
                  {field.options ? <select {...attributes} defaultValue=""><option value="" disabled>Select an option</option>{field.options.map(option => <option key={option}>{option}</option>)}</select> :
                    <div className={'field-input ' + (field.type === 'password' ? 'password-field' : '')}><input {...attributes} defaultValue={mode === 'onboarding' && field.name === 'business' ? business : undefined} maxLength={field.type === 'password' ? 128 : 254} autoComplete={field.autocomplete} type={field.type === 'password' && visible ? 'text' : field.type ?? 'text'} />
                      {field.type === 'password' && <button className="password-toggle" type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button>}</div>}
                  {error && <small id={id + '-error'} className="field-error">{error}</small>}
                </div>
              })}
            </div>
            {mode === 'login' && <Link className="form-forgot" to="/forgot-password">Forgot password?</Link>}
            <button type="submit" className="button button-primary form-submit">{action}<ArrowRight size={17} /></button>
          </form>}
        {mode === 'login' && <p className="auth-switch">New to Tavernum? <Link to="/register">Create a workspace</Link></p>}
        {mode === 'register' && <p className="auth-switch">Already have a workspace? <Link to="/login">Log in</Link></p>}
      </div>
    </section>
    <aside className="auth-visual"><div><Eyebrow>The Tavernum workspace</Eyebrow><h2>Where work<br />comes together.</h2><p>People, schedules and payroll in one view.</p><Dashboard compact /></div></aside>
  </div>
}

