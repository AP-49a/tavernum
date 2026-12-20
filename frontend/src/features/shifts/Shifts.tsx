import { useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { CalendarRange, ChevronLeft, ChevronRight, Plus, Send } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Editor, type Field, type FormValues } from '../../components/Editor'
import {
  Empty,
  Feedback,
  Modal,
  PageHeading,
  Panel,
  Person,
  QueryState,
  Status,
  Table,
  Tabs,
} from '../../components/ui'
import { useMember, workspacePath } from '../../layouts/Shell'
import { api, messageFor } from '../../services/api-client'
import type { Shift } from '../../services/contracts'
import { demoEnabled } from '../../services/mode'
import {
  tenantKey,
  tenantPath,
  useResource,
  useResourceWrite,
  useWeeklySchedule,
} from '../../services/queries'
import { addDays, currentWorkDate, formatDate, startOfWorkWeek } from '../../utils/format'

export default function Shifts() {
  const member = useMember()
  const org = member.organizationId
  const view = useParams()['*'] || ''
  const navigate = useNavigate()
  const client = useQueryClient()
  const canEdit = demoEnabled || member.role === 'owner'
  const [selectedWeek, setWeek] = useState('')
  const schedule = useWeeklySchedule(org, selectedWeek, !demoEnabled)
  const samplePeople = useResource(org, 'employees', { status: 'Active' }, { enabled: demoEnabled })
  const templates = useResource(org, 'templates')
  const sampleShifts = useResource(org, 'shifts', {}, { enabled: demoEnabled })
  const write = useResourceWrite(org, 'shifts')
  const templateWrite = useResourceWrite(org, 'templates')
  const week = selectedWeek || schedule.data?.week || startOfWorkWeek(currentWorkDate())
  const [editing, setEditing] = useState<Shift | null>(null)
  const [template, setTemplate] = useState('')
  const [createTemplate, setCreateTemplate] = useState(false)
  const [publishReview, setPublishReview] = useState<{
    week: string
    version: string
    count: number
  } | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [publishError, setPublishError] = useState('')
  const [message, setMessage] = useState('')
  const days = Array.from({ length: 7 }, (_, offset) => addDays(week, offset))
  const to = (segment = '') => workspacePath(member, 'shifts' + (segment ? '/' + segment : ''))
  const labels = [
    ['', 'Weekly schedule'],
    ['templates', 'Templates'],
    ['availability', 'Availability'],
  ]
  const people = (demoEnabled ? samplePeople.data?.items : schedule.data?.people) ?? []
  const names = new Map(people.map(({ id, name }) => [id, name]))
  const shifts = demoEnabled ? sampleShifts : schedule
  const active = (shifts.data?.items ?? []).filter((item) => days.includes(item.date))
  const drafts = active.filter(
    (item) => item.status === 'Draft' && (demoEnabled || names.has(item.employeeId)),
  )
  const inactiveDrafts =
    !demoEnabled && active.some((item) => item.status === 'Draft' && !names.has(item.employeeId))
  const reviewChanged =
    !demoEnabled && publishReview && publishReview.version !== schedule.data?.draftVersion
  const shiftNames = new Map(names)
  for (const shift of active) {
    if (!shiftNames.has(shift.employeeId))
      shiftNames.set(shift.employeeId, shift.employeeName ?? 'Team member')
  }
  const templateChoice = templates.data?.items.find((item) => item.id === template)
  const fields: Field[] = [
    {
      name: 'employeeId',
      label: 'Employee',
      options: people.map((person) => ({ value: person.id, label: person.name })),
    },
    { name: 'title', label: 'Shift name' },
    { name: 'date', label: 'Shift date', type: 'date' },
    { name: 'start', label: 'Start time', type: 'time' },
    { name: 'end', label: 'End time', type: 'time' },
  ]

  function save(values: FormValues) {
    const body = {
      ...values,
      status: 'Draft' as const,
      ...(!demoEnabled && editing ? { revision: editing.revision } : {}),
    }
    write.mutate(
      { id: editing?.id, body },
      {
        onSuccess: () => {
          setEditing(null)
          setTemplate('')
          setWeek(startOfWorkWeek(values.date))
          setMessage('Shift saved as a draft.')
          navigate(to())
        },
        onError: () => {
          if (!demoEnabled) void schedule.refetch()
        },
      },
    )
  }
  async function publishDrafts() {
    if (publishing || !publishReview) return
    setPublishing(true)
    setPublishError('')
    try {
      if (demoEnabled) {
        for (const item of drafts)
          await write.mutateAsync({ id: item.id, body: { status: 'Published' } })
        setMessage('Weekly schedule published.')
      } else {
        const result = await api<{ published: number }>(tenantPath(org) + '/shifts/publish', {
          method: 'POST',
          body: { week: publishReview.week, version: publishReview.version },
        })
        await client.invalidateQueries({ queryKey: tenantKey(org) })
        setMessage(
          result.published
            ? 'Weekly schedule published.'
            : 'There are no drafts left to publish for this week.',
        )
      }
      setPublishReview(null)
    } catch (error) {
      setPublishError(messageFor(error))
      if (!demoEnabled) void schedule.refetch()
    } finally {
      setPublishing(false)
    }
  }
  function withRoster(content: ReactNode) {
    return demoEnabled ? (
      <QueryState query={samplePeople}>{() => content}</QueryState>
    ) : (
      <QueryState query={schedule}>{() => content}</QueryState>
    )
  }
  const form = (
    <>
      <label className="app-field standalone-field">
        Start from a template
        <select value={template} onChange={(event) => setTemplate(event.target.value)}>
          <option value="">Custom shift</option>
          {templates.data?.items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </select>
      </label>
      <Editor
        key={editing?.id + ':' + template}
        fields={fields}
        initial={{
          date: editing?.date ?? week,
          employeeId: editing?.employeeId ?? '',
          title: editing?.title ?? '',
          start: editing?.start ?? '',
          end: editing?.end ?? '',
          ...(templateChoice
            ? { title: templateChoice.title, start: templateChoice.start, end: templateChoice.end }
            : {}),
        }}
        validate={(values) =>
          values.start && values.end && values.start >= values.end
            ? 'End time must be after start time.'
            : undefined
        }
        submit={save}
        action="Save shift"
        pending={write.isPending}
        error={write.error ? messageFor(write.error) : undefined}
      />
    </>
  )

  return (
    <>
      <PageHeading
        title={view === 'new' ? 'Create shift' : 'Shift scheduling'}
        description={
          'Plan team coverage, review conflicts and publish the weekly schedule.' +
          (schedule.data ? ' Times use ' + schedule.data.timezone + '.' : '')
        }
        actions={
          canEdit &&
          view !== 'new' && (
            <Link
              className="app-button"
              to={to('new')}
              onClick={() => {
                write.reset()
                setMessage('')
              }}
            >
              <Plus size={17} />
              Create shift
            </Link>
          )
        }
      />
      <Tabs
        label="Shift views"
        items={labels.map(([key, label]) => ({ label, to: to(key), active: view === key }))}
      />
      {message && <Feedback>{message}</Feedback>}
      {view === 'new' ? (
        <Panel title="Shift assignment" className="app-form-panel">
          {canEdit ? (
            withRoster(form)
          ) : (
            <Feedback error>Only the workspace owner can assign shifts.</Feedback>
          )}
        </Panel>
      ) : view === 'templates' ? (
        <Panel
          title="Reusable templates"
          action={
            canEdit && (
              <button
                type="button"
                className="app-button secondary small"
                onClick={() => {
                  templateWrite.reset()
                  setCreateTemplate(true)
                }}
              >
                <Plus size={16} />
                Add template
              </button>
            )
          }
        >
          <QueryState query={templates}>
            {(data) =>
              data.items.length ? (
                <Table label="Shift templates" columns={['Template', 'Start time', 'End time']}>
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.title}</strong>
                      </td>
                      <td>{item.start}</td>
                      <td>{item.end}</td>
                    </tr>
                  ))}
                </Table>
              ) : (
                <Empty
                  title="No shift templates"
                  detail="Create a template to reuse common start and end times."
                />
              )
            }
          </QueryState>
        </Panel>
      ) : view === 'availability' ? (
        <Panel
          title="Coverage this week"
          detail="Assignments shown here are based on the current schedule."
        >
          {withRoster(
            people.length ? (
              <Table
                label="Team schedule coverage"
                columns={['Employee', 'Assigned shifts', 'Unassigned days']}
              >
                {people.map((person) => {
                  const assigned = active.filter((item) => item.employeeId === person.id)
                  return (
                    <tr key={person.id}>
                      <td>
                        <Person name={person.name} />
                      </td>
                      <td>{assigned.length}</td>
                      <td>
                        {days
                          .filter((day) => !assigned.some((item) => item.date === day))
                          .map((day) => formatDate(day, { weekday: 'short' }))
                          .join(', ') || '—'}
                      </td>
                    </tr>
                  )
                })}
              </Table>
            ) : (
              <Empty title="No team members" />
            ),
          )}
        </Panel>
      ) : view ? (
        <Empty title="Shift view unavailable" detail="Use the weekly schedule or templates." />
      ) : (
        <Panel
          title="Weekly schedule"
          detail={formatDate(days[0], { day: 'numeric', month: 'short' }) + ' – ' + formatDate(days[6])}
          action={
            <div className="inline-actions">
              <button
                type="button"
                className="app-icon-button"
                aria-label="Previous week"
                onClick={() => setWeek(addDays(week, -7))}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="app-icon-button"
                aria-label="Next week"
                onClick={() => setWeek(addDays(week, 7))}
              >
                <ChevronRight size={18} />
              </button>
              {canEdit && drafts.length > 0 && (
                <button
                  type="button"
                  className="app-button secondary small"
                  onClick={() => {
                    setPublishError('')
                    setPublishReview({
                      week,
                      version: schedule.data?.draftVersion ?? '',
                      count: drafts.length,
                    })
                  }}
                >
                  <Send size={15} />
                  Publish schedule
                </button>
              )}
            </div>
          }
        >
          {canEdit && inactiveDrafts && (
            <Feedback>Reassign drafts for inactive employees before publishing those shifts.</Feedback>
          )}
          <QueryState query={shifts}>
            {() =>
              withRoster(
                shiftNames.size ? (
                  <>
                    <div className="desktop-schedule">
                      <Table
                        label="Weekly shift grid"
                        columns={[
                          'Employee',
                          ...days.map((day) => formatDate(day, { weekday: 'short', day: 'numeric' })),
                        ]}
                      >
                        {[...shiftNames].map(([personId, name]) => (
                          <tr key={personId}>
                            <td>
                              <Person name={name} />
                            </td>
                            {days.map((day) => (
                              <td key={day}>
                                {active
                                  .filter((item) => item.employeeId === personId && item.date === day)
                                  .map((item) => (
                                    <button
                                      key={item.id}
                                      type="button"
                                      disabled={!canEdit}
                                      className={
                                        'shift-chip ' + (item.status === 'Draft' ? 'shift-draft' : '')
                                      }
                                      onClick={() => {
                                        write.reset()
                                        setTemplate('')
                                        setEditing(item)
                                      }}
                                    >
                                      <strong>{item.title}</strong>
                                      <small>
                                        {item.start}–{item.end}
                                        {item.status === 'Draft' ? ' · Draft' : ''}
                                      </small>
                                    </button>
                                  ))}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </Table>
                    </div>
                    <div className="mobile-schedule">
                      {days.map((day) => (
                        <div key={day}>
                          <h3>{formatDate(day, { weekday: 'long', day: 'numeric', month: 'short' })}</h3>
                          {active.filter((item) => item.date === day).length ? (
                            active
                              .filter((item) => item.date === day)
                              .map((item) => (
                                <button
                                  key={item.id}
                                  className="mobile-shift"
                                  type="button"
                                  disabled={!canEdit}
                                  onClick={() => {
                                    write.reset()
                                    setTemplate('')
                                    setEditing(item)
                                  }}
                                >
                                  <CalendarRange size={17} />
                                  <span>
                                    <strong>
                                      {shiftNames.get(item.employeeId)} · {item.title}
                                    </strong>
                                    <small>
                                      {item.start}–{item.end}
                                    </small>
                                  </span>
                                  <Status value={item.status} />
                                </button>
                              ))
                          ) : (
                            <p>No assignments</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <Empty
                    title="No employees to schedule"
                    detail="Add employees before creating assignments."
                  />
                ),
              )
            }
          </QueryState>
        </Panel>
      )}
      {editing && (
        <Modal
          open
          title="Edit shift"
          description="Changes are saved as drafts until the schedule is published."
          close={() => {
            if (!write.isPending) setEditing(null)
          }}
        >
          {form}
        </Modal>
      )}
      {createTemplate && (
        <Modal
          open
          title="Add shift template"
          description="Save reusable hours for a future assignment."
          close={() => {
            if (!templateWrite.isPending) setCreateTemplate(false)
          }}
        >
          <Editor
            fields={fields.slice(-2).concat({ name: 'title', label: 'Template name' }).reverse()}
            submit={(body) =>
              templateWrite.mutate(
                { body: { ...body, color: 'sage' } },
                { onSuccess: () => setCreateTemplate(false) },
              )
            }
            pending={templateWrite.isPending}
            error={templateWrite.error ? messageFor(templateWrite.error) : undefined}
            validate={(values) =>
              values.start >= values.end ? 'End time must be after start time.' : undefined
            }
          />
        </Modal>
      )}
      {publishReview && (
        <Modal
          open
          title="Publish weekly schedule"
          description={
            'Publish ' +
            publishReview.count +
            ' draft assignments for this week? Employees will see the published shifts in their portal.'
          }
          close={() => {
            if (!publishing) setPublishReview(null)
          }}
        >
          {(publishError || reviewChanged) && (
            <Feedback error>
              {publishError || 'The drafts changed. Close this dialog and review the updated schedule.'}
            </Feedback>
          )}
          <div className="app-form-actions">
            <button
              type="button"
              className="app-button"
              disabled={publishing || Boolean(reviewChanged)}
              onClick={() => void publishDrafts()}
            >
              {publishing ? 'Publishing…' : 'Confirm publish'}
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
