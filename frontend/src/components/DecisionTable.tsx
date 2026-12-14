import { useState } from 'react'
import { Editor } from './Editor'
import { Empty, Modal, Status, Table } from './ui'
import { messageFor } from '../services/api-client'
import type { Correction, Leave } from '../services/contracts'
import { useResourceWrite } from '../services/queries'
import { formatDate } from '../utils/format'

type ReviewRecord = Correction | Leave

export function DecisionTable({
  rows,
  names,
  orgId,
  resource,
}: {
  rows: ReviewRecord[]
  names: Map<string, string>
  orgId: string
  resource: 'corrections' | 'leave'
}) {
  const [review, setReview] = useState<{ row: ReviewRecord; status: 'Approved' | 'Rejected' } | null>(
    null,
  )
  const mutation = useResourceWrite(orgId, resource)
  if (!rows.length)
    return <Empty title="No requests to review" detail="New requests appear here when submitted." />
  return (
    <>
      <Table
        label={resource === 'leave' ? 'Leave requests' : 'Attendance corrections'}
        columns={['Employee', 'Dates', 'Request', 'Status', '']}
      >
        {rows.map((row) => (
          <tr key={row.id}>
            <td>
              <strong>{names.get(row.employeeId) ?? 'Team member'}</strong>
            </td>
            <td>
              {'date' in row
                ? formatDate(row.date)
                : formatDate(row.from) + (row.to !== row.from ? ' – ' + formatDate(row.to) : '')}
            </td>
            <td>
              {'type' in row && (
                <strong>
                  {row.type}
                  <br />
                </strong>
              )}
              {row.reason}
              {row.response && <small className="cell-note">Decision: {row.response}</small>}
            </td>
            <td>
              <Status value={row.status} />
            </td>
            <td>
              {row.status === 'Pending' && (
                <div className="inline-actions">
                  {(['Approved', 'Rejected'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      className="app-button small secondary"
                      onClick={() => {
                        mutation.reset()
                        setReview({ row, status })
                      }}
                    >
                      {status === 'Approved' ? 'Approve' : 'Reject'}
                    </button>
                  ))}
                </div>
              )}
            </td>
          </tr>
        ))}
      </Table>
      {review && (
        <Modal
          title={review.status === 'Approved' ? 'Approve request' : 'Reject request'}
          description="Record the reason before confirming your decision."
          open
          close={() => {
            if (!mutation.isPending) setReview(null)
          }}
        >
          <Editor
            fields={[{ name: 'response', label: 'Decision reason', type: 'textarea' }]}
            submit={(values) =>
              mutation.mutate(
                { id: review.row.id, body: { status: review.status, response: values.response } },
                { onSuccess: () => setReview(null) },
              )
            }
            action="Confirm decision"
            pending={mutation.isPending}
            error={mutation.error ? messageFor(mutation.error) : undefined}
          />
        </Modal>
      )}
    </>
  )
}
