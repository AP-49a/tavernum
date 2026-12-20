import { Plus } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Editor } from '../../components/Editor'
import {
  ActionLink,
  Empty,
  Feedback,
  PageHeading,
  Panel,
  QueryState,
  Table,
  Person,
} from '../../components/ui'
import { useMember, workspacePath } from '../../layouts/Shell'
import { messageFor } from '../../services/api-client'
import { useResource, useResourceWrite } from '../../services/queries'
import { can } from '../../utils/permissions'

export default function Departments() {
  const member = useMember()
  const mode = useParams()['*']
  const query = useResource(member.organizationId, 'departments')
  const employees = useResource(member.organizationId, 'employees')
  const mutation = useResourceWrite(member.organizationId, 'departments')
  const navigate = useNavigate()
  const path = (id = '') => workspacePath(member, 'departments' + (id ? '/' + id : ''))
  const write = can(member.role, 'organization:write')
  if (mode === 'new')
    return (
      <>
        <PageHeading
          title="Add department"
          actions={
            <Link className="app-button secondary" to={path()}>
              Back to departments
            </Link>
          }
        />
        <Panel title="Department details" className="app-form-panel">
          {write ? (
            <Editor
              fields={[
                { name: 'name', label: 'Department name' },
                { name: 'manager', label: 'Department manager', optional: true },
                { name: 'description', label: 'Description', type: 'textarea' },
              ]}
              pending={mutation.isPending}
              error={mutation.error ? messageFor(mutation.error) : undefined}
              action="Create department"
              submit={(body) =>
                mutation.mutate({ body }, { onSuccess: (result) => navigate(path(result.id)) })
              }
            />
          ) : (
            <Feedback error>Only a workspace owner can add departments.</Feedback>
          )}
        </Panel>
      </>
    )
  return (
    <QueryState query={query}>
      {({ items }) => {
        const department = items.find((item) => item.id === mode)
        if (mode && !department)
          return (
            <Empty
              title="Department not found"
              detail="Return to the department list to choose another team."
              action={
                <Link className="app-button secondary" to={path()}>
                  Departments
                </Link>
              }
            />
          )
        return department ? (
          <>
            <PageHeading
              title={department.name}
              description={department.description}
              actions={
                <Link className="app-button secondary" to={path()}>
                  All departments
                </Link>
              }
            />
            <Panel
              title="Assigned team"
              detail={department.manager ? 'Managed by ' + department.manager : 'No manager assigned'}
            >
              <QueryState query={employees}>
                {(data) => {
                  const assigned = data.items.filter(
                    (person) => person.departmentId === department.id && person.status === 'Active',
                  )
                  return assigned.length ? (
                    <Table label="Assigned department members" columns={['Employee', 'Designation', '']}>
                      {assigned.map((person) => (
                        <tr key={person.id}>
                          <td>
                            <Person name={person.name} detail={<code>{person.code}</code>} />
                          </td>
                          <td>{person.designation}</td>
                          <td>
                            <ActionLink to={workspacePath(member, 'employees/' + person.id)}>
                              View
                            </ActionLink>
                          </td>
                        </tr>
                      ))}
                    </Table>
                  ) : (
                    <Empty
                      title="No assigned employees"
                      detail="Employees assigned to this department will appear here."
                    />
                  )
                }}
              </QueryState>
            </Panel>
          </>
        ) : (
          <>
            <PageHeading
              title="Departments"
              description="Review department leads and assigned employees."
              actions={
                write && (
                  <Link className="app-button" to={path('new')}>
                    <Plus size={17} />
                    Add department
                  </Link>
                )
              }
            />
            <Panel title="Department directory">
              <QueryState query={employees}>
                {(data) =>
                  items.length ? (
                    <Table
                      label="Departments"
                      columns={['Department', 'Manager', 'Active employees', '']}
                    >
                      {items.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.name}</strong>
                            <small className="cell-note">{item.description}</small>
                          </td>
                          <td>{item.manager || 'Unassigned'}</td>
                          <td>
                            {
                              data.items.filter(
                                (person) =>
                                  person.departmentId === item.id && person.status === 'Active',
                              ).length
                            }
                          </td>
                          <td>
                            <ActionLink to={path(item.id)}>View</ActionLink>
                          </td>
                        </tr>
                      ))}
                    </Table>
                  ) : (
                    <Empty
                      title="No departments yet"
                      detail="Create a department to start assigning your team."
                    />
                  )
                }
              </QueryState>
            </Panel>
          </>
        )
      }}
    </QueryState>
  )
}
