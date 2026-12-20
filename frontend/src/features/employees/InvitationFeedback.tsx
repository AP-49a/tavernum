import { useId, useRef, useState } from 'react'
import { Feedback } from '../../components/ui'
import type { InvitationDelivery } from '../../services/contracts'

export function InvitationFeedback({ result, email }: { result: InvitationDelivery; email: string }) {
  const id = useId()
  const link = useRef<HTMLInputElement>(null)
  const [copied, setCopied] = useState(false)
  if (result.delivery === 'sent') return <Feedback>Invitation email submitted for {email}.</Feedback>

  async function copy() {
    if (result.delivery === 'sent') return
    try {
      await navigator.clipboard.writeText(result.url)
      setCopied(true)
    } catch {
      link.current?.focus()
      link.current?.select()
    }
  }

  return (
    <div className="app-field">
      <Feedback>
        {result.delivery === 'failed' ? 'Email delivery failed. ' : ''}
        Share this private link directly with {email}. Invitation links are valid for 7 days.
      </Feedback>
      <label htmlFor={id}>Invitation link</label>
      <input
        id={id}
        ref={link}
        readOnly
        value={result.url}
        className="identifier"
        onFocus={(event) => event.currentTarget.select()}
      />
      <div>
        <button type="button" className="app-button secondary" onClick={() => void copy()}>
          {copied ? 'Copied' : 'Copy link'}
        </button>
      </div>
    </div>
  )
}
