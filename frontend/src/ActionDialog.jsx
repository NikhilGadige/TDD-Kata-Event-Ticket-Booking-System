import { useEffect, useRef, useState } from 'react'
import { localInputDateTime, money, when } from './format'

const titles = {
  book: 'Book tickets',
  cancel: 'Cancel booking',
  create: 'New event',
  edit: 'Edit event',
  seats: 'Add seats',
  delete: 'Delete event',
}

const submitLabels = { ...titles, book: 'Confirm booking', create: 'Create event', edit: 'Save changes' }

function EventFields({ event }) {
  return (
    <div className="event-fields">
      <label>Event code<input name="code" required maxLength={40} defaultValue={event?.code} /></label>
      <label>Category<input name="category" required maxLength={40} defaultValue={event?.category} /></label>
      <label>Event name<input name="name" required maxLength={120} defaultValue={event?.name} /></label>
      <label>Venue<input name="venue" required maxLength={120} defaultValue={event?.venue} /></label>
      <label>Starts at
        <input name="starts_at" type="datetime-local" required
          defaultValue={event ? localInputDateTime(event.starts_at) : undefined} />
      </label>
      <label>Ticket price
        <input name="ticket_price" type="number" min="0" max="1000000" step="0.01" required
          defaultValue={event?.ticket_price} />
      </label>
      {!event && <label>Initial seats<input name="seats_available" type="number" min="0" step="1" required /></label>}
    </div>
  )
}

function submission(kind, target, values) {
  const eventPath = `/events/${target?.id}`
  if (kind === 'book') return [`${eventPath}/book`, 'POST', { tickets: Number(values.tickets) }]
  if (kind === 'cancel') return [`/bookings/${target.id}/cancel`, 'POST']
  if (kind === 'seats') return [`${eventPath}/add-seats`, 'POST', { seats: Number(values.seats) }]
  if (kind === 'delete') return [eventPath, 'DELETE']
  const body = {
    ...values,
    starts_at: new Date(values.starts_at).toISOString(),
    ticket_price: Number(values.ticket_price),
  }
  if (kind === 'create') {
    body.seats_available = Number(values.seats_available)
    return ['/events', 'POST', body]
  }
  return [eventPath, 'PUT', body]
}

export function ActionDialog({ action: { kind, target }, onClose, onSubmit }) {
  const dialog = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [tickets, setTickets] = useState('1')

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  async function submit(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError('')
    try {
      const [path, method, body] = submission(kind, target, values)
      await onSubmit(kind, path, method, body)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} className="glass-form" aria-labelledby="action-title" onCancel={(event) => {
      event.preventDefault()
      if (!busy) onClose()
    }}>
      <div className="dialog-heading">
        <h2 id="action-title">{titles[kind]}</h2>
        <button type="button" className="close-button" aria-label="Close dialog" disabled={busy} onClick={onClose}>×</button>
      </div>
      <form onSubmit={submit} className="grid gap-4">
        {kind === 'book' && <>
          <div><strong>{target.name}</strong><p className="muted">{target.venue} · {when(target.starts_at)}</p></div>
          <label>Tickets
            <input type="number" required name="tickets" min="1" max={target.seats_available}
              step="1" value={tickets} onChange={(event) => setTickets(event.target.value)} />
          </label>
          <p className="dialog-total"><span>Total</span><strong>{money(Number(tickets) * target.ticket_price)}</strong></p>
        </>}
        {kind === 'cancel' && <p>Cancel your tickets for <strong>{target.event_name}</strong>?</p>}
        {(kind === 'create' || kind === 'edit') && <EventFields event={target} />}
        {kind === 'seats' && <>
          <p>Add capacity to <strong>{target.name}</strong>.</p>
          <label>Seats to add<input name="seats" type="number" min="1" step="1" required /></label>
        </>}
        {kind === 'delete' && <p>Remove <strong>{target.name}</strong> from event listings? Existing bookings will stay in attendee history.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={onClose}>Go back</button>
          <button className={`btn ${kind === 'delete' || kind === 'cancel' ? 'btn-danger' : 'btn-primary'}`}
            disabled={busy}>{submitLabels[kind]}</button>
        </div>
      </form>
    </dialog>
  )
}
