import { useState } from 'react'
import { Download, Plus } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Editor } from '../../components/Editor'
import {
  ActionLink,
  Empty,
  Feedback,
  FileName,
  Modal,
  PageHeading,
  Panel,
  QueryState,
  Status,
  Table,
  Tabs,
} from '../../components/ui'
import { useMember, workspacePath } from '../../layouts/Shell'
import { messageFor } from '../../services/api-client'
import type { PayrollRun } from '../../services/contracts'
import { useResource, useResourceWrite } from '../../services/queries'
import { downloadCsv } from '../../utils/export'
import { currentWorkDate, formatPeriod, money } from '../../utils/format'

function RunReview({ run }: { run: PayrollRun }) {
  const { organizationId } = useMember()
  const write = useResourceWrite(organizationId, 'payroll')
  const [confirm, setConfirm] = useState<'approve' | 'generate' | null>(null)
  const draft = run.status === 'Draft'
  const eligible =
    run.attendanceReviewed && run.reviewed && (!run.exceptions || Boolean(run.exceptionNote))
  const update = (body: Partial<PayrollRun>) =>
    write.mutate({ id: run.id, body }, { onSuccess: () => setConfirm(null) })
  return (
    <>
      <Panel
        title={formatPeriod(run.period)}
        detail="Review an illustrative payroll run."
        action={<Status value={run.status} />}
      >
        <dl className="app-facts payroll-facts">
          <div>
            <dt>Gross pay</dt>
            <dd>{money(run.grossPaise)}</dd>
          </div>
          <div>
            <dt>Deductions</dt>
            <dd>{money(run.deductionPaise)}</dd>
          </div>
          <div>
            <dt>Net pay</dt>
            <dd>{money(run.grossPaise - run.deductionPaise)}</dd>
          </div>
        </dl>
        <ol className="review-list">
          <li>
            <div>
              <strong>1. Review attendance</strong>
              <p>Check attendance for this pay period.</p>
            </div>
            {run.attendanceReviewed ? (
              <Status value="Completed" />
            ) : (
              draft && (
                <button
                  type="button"
                  className="app-button small secondary"
                  disabled={write.isPending}
                  onClick={() => update({ attendanceReviewed: true })}
                >
                  Mark attendance reviewed
                </button>
              )
            )}
          </li>
          <li>
            <div>
              <strong>2. Review earnings and deductions</strong>
              <p>Confirm the sample totals above.</p>
            </div>
            {run.reviewed ? (
              <Status value="Completed" />
            ) : (
              draft && (
                <button
                  type="button"
                  className="app-button small secondary"
                  disabled={write.isPending || !run.attendanceReviewed}
                  onClick={() => update({ reviewed: true })}
                >
                  Mark totals reviewed
                </button>
              )
            )}
          </li>
          <li>
            <div>
              <strong>3. Review exceptions</strong>
              <p>
                {run.exceptions
                  ? run.exceptions + ' item requires a review note.'
                  : 'No exceptions listed.'}
              </p>
            </div>
            {(!run.exceptions || run.exceptionNote) && <Status value="Completed" />}
          </li>
        </ol>
        {Boolean(run.exceptions) && draft && !run.exceptionNote && (
          <div className="app-copy">
            <Editor
              fields={[{ name: 'exceptionNote', label: 'Exception review note', type: 'textarea' }]}
              action="Save exception note"
              pending={write.isPending}
              submit={(value) => update(value)}
            />
          </div>
        )}
        {run.exceptionNote && (
          <div className="app-copy">
            <p>
              <strong>Exception note</strong> {run.exceptionNote}
            </p>
          </div>
        )}
        <div className="table-actions">
          {draft && (
            <button
              type="button"
              className="app-button"
              disabled={!eligible || write.isPending}
              onClick={() => setConfirm('approve')}
            >
              Approve demo payroll
            </button>
          )}
          {run.status === 'Approved' && (
            <button
              type="button"
              className="app-button"
              disabled={write.isPending}
              onClick={() => setConfirm('generate')}
            >
              Generate demo payslips
            </button>
          )}
        </div>
        {!confirm && write.error && <Feedback error>{messageFor(write.error)}</Feedback>}
      </Panel>
      {confirm && (
        <Modal
          open
          title={confirm === 'approve' ? 'Approve demo payroll' : 'Generate demo payslips'}
          description="Confirm this action for the illustrative payroll run. No payment will be made."
          close={() => {
            if (!write.isPending) setConfirm(null)
          }}
        >
          {write.error && <Feedback error>{messageFor(write.error)}</Feedback>}
          <div className="app-form-actions">
            <button
              type="button"
              className="app-button"
              disabled={write.isPending}
              onClick={() =>
                update({ status: confirm === 'approve' ? 'Approved' : 'Payslips generated' })
              }
            >
              {write.isPending ? 'Saving…' : 'Confirm'}
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

export default function Payroll() {
  const member = useMember()
  const view = useParams()['*'] || 'runs'
  const org = member.organizationId
  const navigate = useNavigate()
  const runs = useResource(org, 'payroll')
  const slips = useResource(org, 'payslips')
  const people = useResource(org, 'employees')
  const write = useResourceWrite(org, 'payroll')
  const names = new Map(people.data?.items.map((person) => [person.id, person.name]))
  const to = (segment: string) => workspacePath(member, 'payroll/' + segment)
  return (
    <>
      <PageHeading
        title="Payroll"
        description="Review pay periods and illustrative statements in Indian rupees."
        actions={
          <Link to={to('runs/new')} className="app-button">
            <Plus size={17} />
            New payroll run
          </Link>
        }
      />
      <Feedback>Illustrative payroll preview. Amounts and payslips are sample records.</Feedback>
      <Tabs
        label="Payroll views"
        items={[
          ['runs', 'Payroll runs'],
          ['payslips', 'Payslips'],
          ['history', 'History'],
        ].map(([segment, label]) => ({
          to: to(segment),
          label,
          active: view === segment || (segment === 'runs' && view.startsWith('runs/')),
        }))}
      />
      {view === 'runs/new' ? (
        <Panel title="Start a payroll run" className="app-form-panel">
          <Editor
            fields={[{ name: 'period', label: 'Pay period', type: 'month' }]}
            initial={{ period: currentWorkDate().slice(0, 7) }}
            action="Create draft"
            submit={(body) =>
              write.mutate({ body }, { onSuccess: (result) => navigate(to('runs/' + result.id)) })
            }
            pending={write.isPending}
            error={write.error ? messageFor(write.error) : undefined}
          />
        </Panel>
      ) : view.startsWith('runs/') ? (
        <QueryState query={runs}>
          {(data) => {
            const run = data.items.find((item) => item.id === view.slice(5))
            return run ? (
              <RunReview key={run.id} run={run} />
            ) : (
              <Empty title="Payroll run not found" detail="Choose a run from payroll history." />
            )
          }}
        </QueryState>
      ) : view === 'payslips' ? (
        <Panel title="Available payslips">
          <QueryState query={slips}>
            {(data) =>
              data.items.length ? (
                <Table
                  columns={['Employee', 'Period', 'Gross', 'Deductions', 'Net pay', '']}
                  label="Payslips"
                >
                  {data.items.map((item) => (
                    <tr key={item.id}>
                      <td>{names.get(item.employeeId) ?? 'Employee'}</td>
                      <td>
                        {formatPeriod(item.period)}
                        <FileName name={'demo-payslip-' + item.period + '.csv'} />
                      </td>
                      <td>{money(item.grossPaise)}</td>
                      <td>{money(item.deductionPaise)}</td>
                      <td>{money(item.grossPaise - item.deductionPaise)}</td>
                      <td>
                        <button
                          type="button"
                          className="app-button secondary small"
                          onClick={() =>
                            downloadCsv('demo-payslip-' + item.period + '.csv', [
                              ['Illustrative payslip', names.get(item.employeeId) ?? ''],
                              ['Period', item.period],
                              ['Gross INR', money(item.grossPaise)],
                              ['Deductions INR', money(item.deductionPaise)],
                              ['Net INR', money(item.grossPaise - item.deductionPaise)],
                            ])
                          }
                        >
                          <Download size={15} />
                          Download
                        </button>
                      </td>
                    </tr>
                  ))}
                </Table>
              ) : (
                <Empty
                  title="No payslips available"
                  detail="Generate payslips after approving a demo run."
                />
              )
            }
          </QueryState>
        </Panel>
      ) : ['runs', 'history'].includes(view) ? (
        <Panel title={view === 'history' ? 'Payroll history' : 'Payroll runs'}>
          <QueryState query={runs}>
            {(data) => {
              const rows = data.items
                .filter((run) => view !== 'history' || run.status !== 'Draft')
                .slice()
                .sort((a, b) => b.period.localeCompare(a.period))
              return rows.length ? (
                <Table
                  columns={['Period', 'Gross pay', 'Deductions', 'Net pay', 'Status', '']}
                  label="Payroll runs"
                >
                  {rows.map((run) => (
                    <tr key={run.id}>
                      <td>
                        <strong>{formatPeriod(run.period)}</strong>
                      </td>
                      <td>{money(run.grossPaise)}</td>
                      <td>{money(run.deductionPaise)}</td>
                      <td>{money(run.grossPaise - run.deductionPaise)}</td>
                      <td>
                        <Status value={run.status} />
                      </td>
                      <td>
                        <ActionLink to={to('runs/' + run.id)}>Review</ActionLink>
                      </td>
                    </tr>
                  ))}
                </Table>
              ) : (
                <Empty
                  title="No payroll runs"
                  detail="Create a draft to begin reviewing a pay period."
                />
              )
            }}
          </QueryState>
        </Panel>
      ) : (
        <Empty
          title="Payroll view unavailable"
          detail="Use Payroll runs or Payslips to view available records."
        />
      )}
    </>
  )
}
