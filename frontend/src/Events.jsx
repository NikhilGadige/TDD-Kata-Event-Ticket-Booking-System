import { useState } from 'react'
import { eventCategories } from './categories'
import { money, when } from './format'

const categoryBanners = new Map(eventCategories.map(({ value, artwork }) => [value, artwork]))
const categories = [{ value: '', label: 'All categories' }, ...eventCategories]

export function SearchForm({ initialCategory, onSearch }) {
  const [filtered, setFiltered] = useState(Boolean(initialCategory))
  const [activeCategory, setActiveCategory] = useState(initialCategory)

  function submit(event) {
    event.preventDefault()
    const values = new URLSearchParams()
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (!value.trim()) continue
      if (key === 'date_from' || key === 'date_to') {
        const time = key === 'date_from' ? '00:00:00.000' : '23:59:59.999'
        values.set(key, new Date(`${value}T${time}`).toISOString())
      } else {
        values.set(key, value.trim())
      }
    }
    setFiltered(values.size > 0)
    setActiveCategory(values.get('category')?.toLowerCase() || '')
    onSearch(values.toString())
  }

  function selectCategory(event, category) {
    const form = event.currentTarget.form
    form.elements.namedItem('category').value = category
    form.requestSubmit()
  }

  return (
    <form id="event-search" className="search panel glass-form" onSubmit={submit} onReset={(event) => {
      const category = event.currentTarget.elements.namedItem('category')
      category.defaultValue = ''
      setFiltered(false)
      setActiveCategory('')
      onSearch('')
    }}>
      <div className="search-toolbar">
        <label className="search-name" htmlFor="search-name">Event name
          <input id="search-name" name="name" type="search" placeholder="Search upcoming events" maxLength={120} />
        </label>
        <button className="btn btn-primary">Search events</button>
        {filtered && <button className="btn btn-secondary" type="reset">Clear</button>}
      </div>
      <div className="category-filters" aria-label="Filter by category" role="group">
        {categories.map(({ value, label }) => <button type="button" key={value}
          aria-pressed={activeCategory === value} onClick={(event) => selectCategory(event, value)}>{label}</button>)}
      </div>
      <details>
        <summary>More filters</summary>
        <div className="filter-fields">
          <label>Venue<input name="venue" maxLength={120} /></label>
          <label>Category<input name="category" defaultValue={initialCategory} maxLength={40} placeholder="e.g. concert" /></label>
          <label>From date<input name="date_from" type="date" /></label>
          <label>To date<input name="date_to" type="date" /></label>
          <label>Minimum price<input name="min_price" type="number" min="0" step="0.01" /></label>
          <label>Maximum price<input name="max_price" type="number" min="0" step="0.01" /></label>
        </div>
      </details>
    </form>
  )
}

export function EventCard({ event, now, onBook }) {
  const started = Date.parse(event.starts_at) <= now
  const soldOut = event.seats_available === 0
  const banner = categoryBanners.get(event.category) || ''

  return (
    <article className="event-card panel">
      <div className={`card-banner ${banner}`}>
        {banner && <span className="category-photo" aria-hidden="true" />}
        <span className="category">{event.category}</span>
        <span className="event-code">{event.code}</span>
      </div>
      <div className="card-content">
        <p className="event-date">{when(event.starts_at)}</p>
        <h3>{event.name}</h3>
        <p className="muted">{event.venue}</p>
        <div className="card-footer">
          <div><strong>{money(event.ticket_price)}</strong><p className="muted text-sm">{event.seats_available} seats available</p></div>
          <button className="btn btn-primary" disabled={started || soldOut} onClick={() => onBook(event)}>
            {started ? 'Started' : soldOut ? 'Sold out' : 'Book'}
          </button>
        </div>
      </div>
    </article>
  )
}

export function FeaturedEvent({ event, onBook }) {
  return <aside className="featured-event" aria-label="Featured upcoming event">
    <span className="ticket-label">Upcoming · {event.category}</span>
    <h2>{event.name}</h2>
    <p>{event.venue} · {when(event.starts_at)}</p>
    <div className="featured-footer">
      <strong>{money(event.ticket_price)}</strong>
      <button className="btn btn-primary" onClick={() => onBook(event)}>View tickets</button>
    </div>
  </aside>
}

export function BookingCard({ booking, now, onCancel }) {
  const canCancel = booking.can_cancel && Date.parse(booking.event_starts_at) > now
  const confirmed = booking.status === 'confirmed'
  return (
    <article className="record panel">
      <div className="record-info">
        <span className={`booking-status ${confirmed ? 'confirmed' : 'cancelled'}`}>{confirmed ? 'Confirmed' : 'Cancelled'}</span>
        <h2>{booking.event_name}</h2>
        <p className="muted">{booking.event_venue} · {when(booking.event_starts_at)}</p>
        <p className="muted text-sm">Booked {when(booking.booked_at)}</p>
      </div>
      <div className="record-actions">
        <p><strong>{money(booking.total_price)}</strong> · {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</p>
        {canCancel && <button className="btn btn-secondary" onClick={() => onCancel(booking)}>Cancel booking</button>}
      </div>
    </article>
  )
}

export function AdminCard({ event, onAction }) {
  return (
    <article className="record panel">
      <div className="record-info">
        <p className="event-date">{event.code} · {event.category}</p>
        <h2>{event.name}</h2>
        <p className="muted">{event.venue} · {when(event.starts_at)}</p>
        <p>{money(event.ticket_price)} · <span>{event.seats_available} seats available</span></p>
      </div>
      <div className="record-actions">
        <button className="btn btn-secondary" onClick={() => onAction('edit', event)}>Edit</button>
        <button className="btn btn-secondary" onClick={() => onAction('seats', event)}>Add seats</button>
        <button className="btn btn-danger-outline" onClick={() => onAction('delete', event)}>Delete</button>
      </div>
    </article>
  )
}
