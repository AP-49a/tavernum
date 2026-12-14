import { useState } from 'react'
import { CalendarDays, Plus } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { DecisionTable } from '../../components/DecisionTable'
import { Editor } from '../../components/Editor'
import { Empty, Modal, PageHeading, Panel, QueryState, Status, Table, Tabs } from '../../components/ui'
import { useMember, workspacePath } from '../../layouts/Shell'
import { messageFor } from '../../services/api-client'
import { useOrganization, useResource, useResourceWrite } from '../../services/queries'
import { currentWorkDate, formatDate } from '../../utils/format'

export default function LeavePage() {
  const member = useMember()
  const id = member.organizationId
  const section = useParams()['*'] || 'requests'
  const [status, setStatus] = useState('')
  const [holiday, setHoliday] = useState(false)
  const requests = useResource(id, 'leave', { status: section === 'requests' ? status : '' })
  const balances = useResource(id, 'balances')
  const holidays = useResource(id, 'holidays')
  const people = useResource(id, 'employees')
  const organization = useOrganization(id)
  const write = useResourceWrite(id, 'holidays')
  const names = new Map(people.data?.items.map((person) => [person.id, person.name]))
  const path = (value: string) => workspacePath(member, 'leave/' + value)
  const tabs = [
    ['requests', 'Requests'],
    ['calendar', 'Team calendar'],
    ['balances', 'Balances'],
    ['policies', 'Policies'],
    ['holidays', 'Holidays'],
  ]
  return (
    <>
      <PageHeading
        title="Leave management"
        description="Review time-off decisions, team availability and leave balances."
        actions={
          section === 'holidays' &&
          member.role === 'owner' && (
            <button
              type="button"
              className="app-button"
              onClick={() => {
                write.reset()
                setHoliday(true)
              }}
            >
              <Plus size={17} />
              Add holiday
            </button>
          )
        }
      />
      <Tabs
        label="Leave views"
        items={tabs.map(([key, label]) => ({ to: path(key), label, active: section === key }))}
      />
      {section === 'requests' ? (
        <Panel title="Leave requests">
          <div className="filter-bar">
            <label>
              Status
              <select value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="">All requests</option>
                {['Pending', 'Approved', 'Rejected', 'Cancelled'].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          </div>
          <QueryState query={requests}>
            {(data) => <DecisionTable rows={data.items} orgId={id} names={names} resource="leave" />}
          </QueryState>
        </Panel>
      ) : section === 'calendar' ? (
        <Panel title="Team availability" detail="Scheduled time off from approved leave requests.">
          <QueryState query={requests}>
            {(data) => {
              const approved = data.items
                .filter((item) => item.status === 'Approved')
                .sort((a, b) => a.from.localeCompare(b.from))
              return approved.length ? (
                <div className="dashboard-list">
                  {approved.map((item) => (
                    <div key={item.id}>
                      <CalendarDays size={18} />
                      <div>
                        <strong>{names.get(item.employeeId) ?? 'Team member'}</strong>
                        <small>{item.type} leave</small>
                      </div>
                      <span>
                        {formatDate(item.from)}
                        {item.to !== item.from ? ' – ' + formatDate(item.to) : ''}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <Empty
                  title="No approved time off"
                  detail="Approved leave appears on the team calendar."
                />
              )
            }}
          </QueryState>
        </Panel>
      ) : section === 'balances' ? (
        <Panel title="Leave balances">
          <QueryState query={balances}>
            {(data) =>
              data.items.length ? (
                <Table
                  columns={['Employee', 'Leave type', 'Allocated', 'Used', 'Available']}
                  label="Leave balances"
                >
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td>{names.get(item.employeeId) ?? 'Team member'}</td>
                      <td>{item.type}</td>
                      <td>{item.allocated}</td>
                      <td>{item.used}</td>
                      <td>{item.allocated - item.used}</td>
                    </tr>
                  ))}
                </Table>
              ) : (
                <Empty title="No leave balances are available" />
              )
            }
          </QueryState>
        </Panel>
      ) : section === 'holidays' ? (
        <Panel title="Holiday calendar">
          <QueryState query={holidays}>
            {(data) =>
              data.items.length ? (
                <Table columns={['Holiday', 'Date', 'Status']} label="Holidays">
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.title}</td>
                      <td>{formatDate(item.date)}</td>
                      <td>
                        <Status value="Holiday" />
                      </td>
                    </tr>
                  ))}
                </Table>
              ) : (
                <Empty title="No holidays listed" detail="Add your first company holiday when ready." />
              )
            }
          </QueryState>
        </Panel>
      ) : section === 'policies' ? (
        <Panel title="Time-off policy">
          <QueryState query={organization}>
            {(data) => (
              <div className="app-copy">
                <p>{data.leavePolicy}</p>
                {member.role === 'owner' && (
                  <Link className="app-link" to={workspacePath(member, 'settings/leave')}>
                    Edit leave policy
                  </Link>
                )}
              </div>
            )}
          </QueryState>
        </Panel>
      ) : (
        <Empty title="Leave view not found" detail="Choose an available leave view." />
      )}
      {holiday && (
        <Modal
          open
          title="Add holiday"
          description="Add a date to your workspace holiday calendar."
          close={() => {
            if (!write.isPending) setHoliday(false)
          }}
        >
          <Editor
            fields={[
              { name: 'title', label: 'Holiday name' },
              { name: 'date', label: 'Date', type: 'date' },
            ]}
            initial={{ date: currentWorkDate() }}
            action="Add holiday"
            submit={(body) => write.mutate({ body }, { onSuccess: () => setHoliday(false) })}
            pending={write.isPending}
            error={write.error ? messageFor(write.error) : undefined}
          />
        </Modal>
      )}
    </>
  )
}
