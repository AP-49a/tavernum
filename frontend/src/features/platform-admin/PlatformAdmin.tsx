import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Activity, Building2, Users } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Empty, Feedback, PageHeading, Panel, QueryState, Status, Table } from '../../components/ui'
import { api } from '../../services/api-client'

type PlatformOverview = {
  organizations: { id: string; name: string; city: string; employees: number }[]
  accounts: { name: string; email: string; role: string }[]
  systems: { name: string; status: string }[]
}

export default function PlatformAdmin() {
  const view = useParams()['*'] || 'dashboard'
  const [filter, setFilter] = useState('')
  const overview = useQuery({
    queryKey: ['platform', 'overview'],
    queryFn: ({ signal }) => api<PlatformOverview>('/admin/overview', { signal }),
  })
  const match = (value: string) => value.toLowerCase().includes(filter.toLowerCase().trim())
  return (
    <>
      <PageHeading
        title={
          view === 'organizations'
            ? 'Organizations'
            : view === 'users'
              ? 'Platform accounts'
              : view === 'system-health'
                ? 'System status'
                : 'Platform overview'
        }
        description="Review platform-level organization and account information."
      />
      <Feedback>
        Platform administration shows organization and account metadata. Employee and payroll records
        remain inside their workspaces.
      </Feedback>
      <QueryState query={overview}>
        {(data) =>
          view === 'dashboard' ? (
            <div className="workspace-metrics admin-metrics">
              {[
                {
                  label: 'Organizations',
                  count: data.organizations.length,
                  icon: Building2,
                  to: 'organizations',
                },
                { label: 'Accounts', count: data.accounts.length, icon: Users, to: 'users' },
                {
                  label: 'System components',
                  count: data.systems.length,
                  icon: Activity,
                  to: 'system-health',
                },
              ].map(({ label, count, icon: Icon, to }) => (
                <Link key={to} to={'/admin/' + to} className="workspace-metric">
                  <span className="metric-icon mint">
                    <Icon size={18} />
                  </span>
                  <span>{label}</span>
                  <strong>{count}</strong>
                </Link>
              ))}
            </div>
          ) : view === 'system-health' ? (
            <Panel title="Platform components">
              <Table columns={['Component', 'Status']} label="System status">
                {data.systems.map((item) => (
                  <tr key={item.name}>
                    <td>{item.name}</td>
                    <td>
                      <Status value={item.status} />
                    </td>
                  </tr>
                ))}
              </Table>
            </Panel>
          ) : view === 'organizations' || view === 'users' ? (
            <Panel title={view === 'organizations' ? 'Business accounts' : 'User directory'}>
              <div className="filter-bar">
                <label>
                  {view === 'organizations' ? 'Search organizations' : 'Search accounts'}
                  <input
                    type="search"
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                  />
                </label>
              </div>
              {view === 'organizations' ? (
                <Table columns={['Business', 'City', 'Employee count']} label="Organizations">
                  {data.organizations
                    .filter((item) => match(item.name))
                    .map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.name}</strong>
                        </td>
                        <td>{item.city}</td>
                        <td>{item.employees}</td>
                      </tr>
                    ))}
                </Table>
              ) : (
                <Table columns={['Name', 'Account email', 'Role']} label="Platform accounts">
                  {data.accounts
                    .filter((item) => match(item.name + ' ' + item.email))
                    .map((item) => (
                      <tr key={item.email}>
                        <td>{item.name}</td>
                        <td>{item.email}</td>
                        <td>{item.role}</td>
                      </tr>
                    ))}
                </Table>
              )}
            </Panel>
          ) : (
            <Empty
              title="This administration screen is unavailable"
              detail="Use Organizations, Accounts or System status."
            />
          )
        }
      </QueryState>
    </>
  )
}
