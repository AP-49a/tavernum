import { useState } from 'react'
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
import { messageFor } from '../../services/api-client'
import type { Shift } from '../../services/contracts'
import { useResource, useResourceWrite } from '../../services/queries'
import { addDays, currentWorkDate, formatDate, startOfWorkWeek } from '../../utils/format'

export default function Shifts() {
  const member = useMember()
  const org = member.organizationId
  const view = useParams()['*'] || ''
  const navigate = useNavigate()
  const people = useResource(org, 'employees', { status: 'Active' })
  const templates = useResource(org, 'templates')
  const shifts = useResource(org, 'shifts')
  const write = useResourceWrite(org, 'shifts')
  const templateWrite = useResourceWrite(org, 'templates')
  const [week, setWeek] = useState(() => startOfWorkWeek(currentWorkDate()))
  const [editing, setEditing] = useState<Shift | null>(null)
  const [template, setTemplate] = useState('')
  const [createTemplate, setCreateTemplate] = useState(false)
  const [publish, setPublish] = useState(false)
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
  const names = new Map(people.data?.items.map((person) => [person.id, person.name]))
  const active = (shifts.data?.items ?? []).filter((item) => days.includes(item.date))
  const drafts = active.filter((item) => item.status === 'Draft')
  const templateChoice = templates.data?.items.find((item) => item.id === template)
  const fields: Field[] = [
    {
      name: 'employeeId',
      label: 'Employee',
      options: (people.data?.items ?? []).map((person) => ({ value: person.id, label: person.name })),
    },
    { name: 'title', label: 'Shift name' },
    { name: 'date', label: 'Shift date', type: 'date' },
    { name: 'start', label: 'Start time', type: 'time' },
    { name: 'end', label: 'End time', type: 'time' },
  ]

  function save(values: FormValues) {
    const body = { ...values, status: 'Draft' as const }
    write.mutate(
      { id: editing?.id, body },
      {
        onSuccess: () => {
          setEditing(null)
          setTemplate('')
          setMessage('Shift saved as a draft.')
          navigate(to())
        },
      },
    )
  }
  async function publishDrafts() {
    if (publishing) return
    setPublishing(true)
    setPublishError('')
    try {
      for (const item of drafts) await write.mutateAsync({ id: item.id, body: { status: 'Published' } })
      setPublish(false)
      setMessage('Weekly schedule published.')
    } catch (error) {
      setPublishError(messageFor(error))
    } finally {
      setPublishing(false)
    }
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
          ...(editing ?? { date: week }),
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
        description="Plan team coverage, review conflicts and publish the weekly schedule."
        actions={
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
          <QueryState query={people}>{() => form}</QueryState>
        </Panel>
      ) : view === 'templates' ? (
        <Panel
          title="Reusable templates"
          action={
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
          <QueryState query={people}>
            {(data) =>
              data.items.length ? (
                <Table
                  label="Team schedule coverage"
                  columns={['Employee', 'Assigned shifts', 'Unassigned days']}
                >
                  {data.items.map((person) => {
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
              )
            }
          </QueryState>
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
              {drafts.length > 0 && (
                <button
                  type="button"
                  className="app-button secondary small"
                  onClick={() => {
                    setPublishError('')
                    setPublish(true)
                  }}
                >
                  <Send size={15} />
                  Publish schedule
                </button>
              )}
            </div>
          }
        >
          <QueryState query={shifts}>
            {() => (
              <QueryState query={people}>
                {(data) =>
                  data.items.length ? (
                    <>
                      <div className="desktop-schedule">
                        <Table
                          label="Weekly shift grid"
                          columns={[
                            'Employee',
                            ...days.map((day) => formatDate(day, { weekday: 'short', day: 'numeric' })),
                          ]}
                        >
                          {data.items.map((person) => (
                            <tr key={person.id}>
                              <td>
                                <Person name={person.name} />
                              </td>
                              {days.map((day) => (
                                <td key={day}>
                                  {active
                                    .filter((item) => item.employeeId === person.id && item.date === day)
                                    .map((item) => (
                                      <button
                                        key={item.id}
                                        type="button"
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
                            <h3>
                              {formatDate(day, { weekday: 'long', day: 'numeric', month: 'short' })}
                            </h3>
                            {active.filter((item) => item.date === day).length ? (
                              active
                                .filter((item) => item.date === day)
                                .map((item) => (
                                  <button
                                    key={item.id}
                                    className="mobile-shift"
                                    type="button"
                                    onClick={() => {
                                      write.reset()
                                      setTemplate('')
                                      setEditing(item)
                                    }}
                                  >
                                    <CalendarRange size={17} />
                                    <span>
                                      <strong>
                                        {names.get(item.employeeId) ?? 'Team member'} · {item.title}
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
                  )
                }
              </QueryState>
            )}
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
      {publish && (
        <Modal
          open
          title="Publish weekly schedule"
          description={
            'Publish ' +
            drafts.length +
            ' draft assignments for this week? Employees will see the published shifts in their portal.'
          }
          close={() => {
            if (!publishing) setPublish(false)
          }}
        >
          {publishError && <Feedback error>{publishError}</Feedback>}
          <div className="app-form-actions">
            <button
              type="button"
              className="app-button"
              disabled={publishing || !drafts.length}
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
