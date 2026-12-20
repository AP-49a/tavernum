import * as Dialog from '@radix-ui/react-dialog'
import { AlertCircle, ChevronRight, Inbox, LoaderCircle, X } from 'lucide-react'
import { Children, cloneElement, isValidElement, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { UseQueryResult } from '@tanstack/react-query'
import { messageFor } from '../services/api-client'

export function PageHeading({
  title,
  description,
  actions,
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="app-page-head">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  )
}

export function Panel({
  title,
  detail,
  action,
  children,
  className = '',
}: {
  title?: string
  detail?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={'app-panel ' + className}>
      {(title || action) && (
        <div className="panel-heading">
          <div>
            {title && <h2>{title}</h2>}
            {detail && <p>{detail}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

const positives = [
  'active',
  'present',
  'approved',
  'published',
  'available',
  'payslips generated',
  'checked in',
  'completed',
]
const cautions = ['late', 'pending', 'invited', 'half day', 'in review']
const negatives = ['absent', 'rejected', 'cancelled']
export function Status({ value }: { value: string }) {
  const state = value.toLowerCase()
  const tone = positives.includes(state)
    ? 'good'
    : cautions.includes(state)
      ? 'warn'
      : negatives.includes(state)
        ? 'bad'
        : 'neutral'
  return (
    <span className={'app-status status-' + tone}>
      <i aria-hidden="true" />
      {value}
    </span>
  )
}

export function Person({ name, detail }: { name: string; detail?: ReactNode }) {
  const initials = name
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
  return (
    <span className="app-person">
      <span className="app-avatar" aria-hidden="true">
        {initials}
      </span>
      <span>
        <strong>{name}</strong>
        {detail && <small>{detail}</small>}
      </span>
    </span>
  )
}

export function FileName({ name }: { name: string }) {
  const characters = Array.from(name)
  return (
    <span className="file-name" title={name}>
      <span className="sr-only">{name}</span>
      <span className="file-name-start" aria-hidden="true">
        {characters.slice(0, -13).join('')}
      </span>
      <span className="file-name-end" aria-hidden="true">
        {characters.slice(-13).join('')}
      </span>
    </span>
  )
}

export function Feedback({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <div className={'app-feedback ' + (error ? 'feedback-error' : '')} role={error ? 'alert' : 'status'}>
      <AlertCircle size={16} /> <span>{children}</span>
    </div>
  )
}

export function Loading({ label = 'Loading workspace' }: { label?: string }) {
  return (
    <div className="app-loading" role="status">
      <LoaderCircle size={19} className="app-spinner" />
      {label}…
    </div>
  )
}

export function Empty({
  title = 'No records found',
  detail = 'Adjust the filters or add a record to get started.',
  action,
}: {
  title?: string
  detail?: string
  action?: ReactNode
}) {
  return (
    <div className="app-empty">
      <Inbox size={25} />
      <h3>{title}</h3>
      <p>{detail}</p>
      {action}
    </div>
  )
}

export function QueryState<T>({
  query,
  children,
}: {
  query: UseQueryResult<T>
  children: (data: T) => ReactNode
}) {
  if (query.isPending) return <Loading />
  if (query.isError)
    return (
      <div className="app-query-error">
        <Feedback error>{messageFor(query.error)}</Feedback>
        <button type="button" className="app-button secondary" onClick={() => void query.refetch()}>
          Retry
        </button>
      </div>
    )
  return children(query.data)
}

export function Tabs({
  items,
  label,
}: {
  items: { to: string; label: string; active?: boolean }[]
  label: string
}) {
  return (
    <nav className="app-tabs" aria-label={label}>
      {items.map((item) => (
        <Link key={item.to} to={item.to} aria-current={item.active ? 'page' : undefined}>
          {item.label}
        </Link>
      ))}
    </nav>
  )
}

export function Table({
  columns,
  children,
  label,
}: {
  columns: string[]
  children: ReactNode
  label: string
}) {
  return (
    <div className="app-table-overflow" tabIndex={0} role="region" aria-label={label}>
      <table className="app-table" role="table">
        <thead role="rowgroup">
          <tr role="row">
            {columns.map((column) => (
              <th scope="col" role="columnheader" key={column} aria-label={column || 'Actions'}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {Children.map(children, (row) => {
            if (!isValidElement<{ children: ReactNode; role?: string }>(row) || row.type !== 'tr')
              return row
            return cloneElement(
              row,
              { role: 'row' },
              Children.map(row.props.children, (cell, index) => {
                if (
                  !isValidElement<{ children?: ReactNode; role?: string; 'data-label'?: string }>(
                    cell,
                  ) ||
                  cell.type !== 'td'
                )
                  return cell
                return cloneElement(
                  cell,
                  { role: 'cell', 'data-label': columns[index] ?? '' },
                  <div className="app-cell-content">{cell.props.children}</div>,
                )
              }),
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function ActionLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="app-link" to={to}>
      {children}
      <ChevronRight size={14} />
    </Link>
  )
}

export function Modal({
  title,
  description,
  open,
  close,
  children,
}: {
  title: string
  description: string
  open: boolean
  close: () => void
  children: ReactNode
}) {
  const previous = useRef<HTMLElement | null>(null)
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!value) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="app-overlay" />
        <Dialog.Content
          className="app-dialog"
          onOpenAutoFocus={() => {
            previous.current =
              document.activeElement instanceof HTMLElement ? document.activeElement : null
          }}
          onCloseAutoFocus={(event) => {
            if (!previous.current?.isConnected) return
            event.preventDefault()
            previous.current.focus()
          }}
        >
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{description}</Dialog.Description>
          <Dialog.Close className="app-icon-button dialog-close" aria-label="Close">
            <X size={18} />
          </Dialog.Close>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function Pager({
  page,
  pageSize,
  total,
  change,
}: {
  page: number
  pageSize: number
  total: number
  change: (page: number) => void
}) {
  const last = Math.max(1, Math.ceil(total / pageSize))
  return (
    <div className="app-pager">
      <span>
        {total ? (page - 1) * pageSize + 1 : 0}–{Math.min(total, page * pageSize)} of {total}
      </span>
      <div>
        <button
          type="button"
          className="app-button secondary small"
          disabled={page <= 1}
          onClick={() => change(page - 1)}
        >
          Previous
        </button>
        <button
          type="button"
          className="app-button secondary small"
          disabled={page >= last}
          onClick={() => change(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  )
}
