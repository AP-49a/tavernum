import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2 } from 'lucide-react'
import { AuthLayout } from '../../layouts/AuthLayout'
import { PageHeading, QueryState } from '../../components/ui'
import { Editor, type Field, type FormValues } from '../../components/Editor'
import { useCompleteOnboarding, useOrganization } from '../../services/queries'
import type { Membership, Organization } from '../../services/contracts'
import { messageFor } from '../../services/api-client'
import { membershipHome } from '../../utils/permissions'
import { InvitationFeedback } from '../employees/InvitationFeedback'

import { demoEnabled } from '../../services/mode'

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const daysOptions = [
  { value: 'Mon,Tue,Wed,Thu,Fri', label: 'Monday–Friday' },
  { value: 'Mon,Tue,Wed,Thu,Fri,Sat', label: 'Monday–Saturday' },
  { value: weekdays.join(','), label: 'Every day' },
]
const stages: { title: string; description: string; fields: Field[] }[] = [
  {
    title: 'Business profile',
    description: 'Confirm the basic details for your new workspace.',
    fields: [
      { name: 'name', label: 'Business name' },
      { name: 'industry', label: 'Industry' },
    ],
  },
  {
    title: 'Location and timezone',
    description: 'Choose the timezone used for attendance and schedules.',
    fields: [
      { name: 'city', label: 'Primary city' },
      {
        name: 'timezone',
        label: 'Timezone',
        options: [
          { value: 'Asia/Kolkata', label: 'India Standard Time (Asia/Kolkata)' },
          { value: 'Asia/Dubai', label: 'Gulf Standard Time (Asia/Dubai)' },
          { value: 'UTC', label: 'UTC' },
        ],
      },
    ],
  },
  {
    title: 'Working schedule',
    description: 'Set the default workweek and working hours.',
    fields: [
      { name: 'days', label: 'Working days', options: daysOptions },
      { name: 'start', label: 'Start time', type: 'time' },
      { name: 'end', label: 'End time', type: 'time' },
      { name: 'holiday', label: 'First company holiday', type: 'date', optional: true },
    ],
  },
  {
    title: 'First department',
    description: 'Create a department to organize employees.',
    fields: [{ name: 'department', label: 'Department name' }],
  },
  {
    title: 'Invite a teammate',
    description: demoEnabled
      ? 'Add an optional sample invitation, or finish without inviting anyone.'
      : 'Enter a work email to invite your first employee, or finish setup without an invitation.',
    fields: [{ name: 'inviteEmail', label: 'Work email', type: 'email', optional: true }],
  },
]

export function WorkspacePicker({ memberships }: { memberships: Membership[] }) {
  return (
    <AuthLayout>
      <h1>Choose a workspace.</h1>
      <p>Open a workspace where your account has access.</p>
      <div className="workspace-picker">
        {memberships.map((member) => (
          <Link className="app-picker-item" key={member.organizationId} to={membershipHome(member)}>
            <Building2 size={21} />
            <span>
              <strong>{member.organization}</strong>
              <small>
                {member.role} · {member.onboarded ? 'Workspace' : 'Setup required'}
              </small>
            </span>
          </Link>
        ))}
        {!memberships.length && <p>Your account does not have a workplace membership yet.</p>}
      </div>
    </AuthLayout>
  )
}

export function Onboarding({ member }: { member: Membership }) {
  const organization = useOrganization(member.organizationId)
  return (
    <QueryState query={organization}>
      {(draft) => <SetupForm member={member} draft={draft} />}
    </QueryState>
  )
}

function SetupForm({ member, draft }: { member: Membership; draft: Organization }) {
  const [step, setStep] = useState(0)
  const [values, update] = useState<FormValues>({
    name: draft.name,
    industry: draft.industry,
    city: draft.city,
    timezone: draft.timezone,
    days: draft.workingDays.join(','),
    start: draft.start,
    end: draft.end,
  })
  const { mutation: action, openWorkspace } = useCompleteOnboarding(member.organizationId)
  const stage = stages[step]
  const final = step === stages.length - 1

  function submit(fields: FormValues) {
    const next = { ...values, ...fields }
    update(next)
    if (!final) {
      setStep(step + 1)
      return
    }
    if (action.isPending) return
    const { days, ...profile } = next
    action.mutate({ ...profile, workingDays: days.split(',') })
  }

  if (action.data?.invitation) {
    const { invitation, session } = action.data
    return (
      <AuthLayout>
        <PageHeading title="Your workspace is ready" />
        <InvitationFeedback result={invitation} email={values.inviteEmail} />
        <div className="app-form-actions">
          <button type="button" className="app-button" onClick={() => openWorkspace(session)}>
            Open workspace
          </button>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout backTo="/select-workspace" backLabel="Workspaces">
      <div className="setup-progress" aria-label={'Step ' + (step + 1) + ' of ' + stages.length}>
        {stages.map((item, index) => (
          <i key={item.title} className={index <= step ? 'complete' : ''} />
        ))}
      </div>
      <p className="form-note">
        Step {step + 1} of {stages.length}
      </p>
      <PageHeading title={stage.title} description={stage.description} />
      <Editor
        key={step}
        fields={stage.fields}
        initial={values}
        submit={submit}
        action={final ? 'Finish setup' : 'Continue'}
        pending={action.isPending}
        error={action.error ? messageFor(action.error) : undefined}
        validate={(fields) =>
          step === 2 && fields.start >= fields.end ? 'End time must be after start time.' : undefined
        }
        secondaryActions={
          <>
            {step > 0 && (
              <button
                type="button"
                className="app-button secondary"
                disabled={action.isPending}
                onClick={() => setStep(step - 1)}
              >
                Back
              </button>
            )}
            {final && (
              <button
                type="button"
                className="app-button secondary"
                disabled={action.isPending}
                onClick={() => submit({ inviteEmail: '' })}
              >
                Skip invitation
              </button>
            )}
          </>
        }
      />
    </AuthLayout>
  )
}
