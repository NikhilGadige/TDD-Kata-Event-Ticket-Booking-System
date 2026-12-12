import { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/host-grotesk/latin-500.css'
import '@fontsource/host-grotesk/latin-600.css'
import '@fontsource/instrument-sans/latin-400.css'
import '@fontsource/instrument-sans/latin-600.css'
import '@fontsource/instrument-sans/latin-700.css'
import { api } from './api'
import { ActionDialog } from './ActionDialog'
import { Brand } from './Auth'
import { AdminCard, BookingCard, EventCard, SearchForm } from './Events'
import { Landing } from './Landing'
import './styles.css'

const sessionKey = 'gather-session'
const completionMessages = {
  book: 'Booking confirmed.',
  cancel: 'Booking cancelled.',
  create: 'Event created.',
  edit: 'Event updated.',
  seats: 'Seats added.',
  delete: 'Event deleted.',
}

function storedSession() {
  try {
    const session = JSON.parse(sessionStorage.getItem(sessionKey))
    return session?.access_token && session?.user?.email ? session : null
  } catch {
    return null
  }
}

function Header({ user, view, onNavigate, onSignOut }) {
  const tabs = [['events', 'Explore events'], ['bookings', 'My bookings']]
  if (user.role === 'admin') tabs.push(['admin', 'Manage events'])
  return (
    <header className="site-header">
      <div className="header-content">
        <button type="button" onClick={() => onNavigate('events')} aria-label="Gather home"><Brand /></button>
        <nav aria-label="Main navigation">
          {tabs.map(([page, label]) => <button type="button" key={page}
            aria-current={view === page ? 'page' : undefined}
            onClick={() => onNavigate(page)}>{label}</button>)}
        </nav>
        <div className="account">
          <span className="account-avatar" title={user.email}>{user.email.charAt(0).toUpperCase()}</span>
          <button className="text-link" type="button" onClick={onSignOut}>Sign out</button>
        </div>
      </div>
    </header>
  )
}

function useRecords(path, token, revision, onExpired) {
  const [result, setResult] = useState(null)
  const key = `${path}:${revision}:${token}`

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    api(path, { token, signal: controller.signal }).then((items) => {
      if (!controller.signal.aborted) setResult({ key, items })
    }).catch((error) => {
      if (controller.signal.aborted) return
      if (error.status === 401) onExpired()
      else setResult({ key, error: error.message })
    })
    return () => controller.abort()
  }, [path, token, revision, key, onExpired])

  return result?.key === key ? result : null
}

function RecordList({ result, empty, children }) {
  if (!result) return <p role="status" className="empty panel">Loading…</p>
  if (result.error) return <p className="error" role="alert">{result.error}</p>
  if (!result.items.length) return <p className="empty panel">{empty}</p>
  return children(result.items)
}

function App() {
  const [session, setSession] = useState(storedSession)
  const [view, setView] = useState('events')
  const [query, setQuery] = useState('')
  const [revision, setRevision] = useState(0)
  const [notice, setNotice] = useState('')
  const [action, setAction] = useState(null)
  const [clock, setClock] = useState(Date.now)
  const token = session?.access_token

  const endSession = useCallback((message = '') => {
    sessionStorage.removeItem(sessionKey)
    setSession(null)
    setAction(null)
    setNotice(message)
    setView('events')
    setQuery('')
    const anchor = message ? '#access' : ''
    window.history.replaceState(null, '', window.location.pathname + window.location.search + anchor)
    if (message) requestAnimationFrame(() => document.getElementById('access')?.scrollIntoView())
    else window.scrollTo(0, 0)
  }, [])
  const onExpired = useCallback(() => endSession('Your session expired. Sign in to continue.'), [endSession])
  let path = '/events'
  if (view === 'events' && query) path = `/events/search?${query}`
  if (view === 'bookings') path = '/bookings/me'
  if (view === 'admin') path = '/events?include_past=true'
  const result = useRecords(path, token, revision, onExpired)

  useEffect(() => {
    if (!token) return
    const timer = setInterval(() => setClock(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [token])

  function signIn(nextSession) {
    sessionStorage.setItem(sessionKey, JSON.stringify(nextSession))
    setClock(Date.now())
    setSession(nextSession)
    setNotice('')
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    window.scrollTo(0, 0)
  }

  function navigate(nextView) {
    if (nextView === view) return
    setView(nextView)
    setQuery('')
    setNotice('')
    setRevision((value) => value + 1)
    window.scrollTo(0, 0)
  }

  async function submitAction(kind, endpoint, method, body) {
    try {
      await api(endpoint, { method, body, token })
    } catch (error) {
      if (error.status === 401) onExpired()
      throw error
    }
    setAction(null)
    setNotice(completionMessages[kind])
    setRevision((value) => value + 1)
  }

  if (!session) return <Landing onSignIn={signIn} message={notice} />

  function openAction(kind, target) {
    setAction({ kind, target })
  }

  return <>
    <Header user={session.user} view={view} onNavigate={navigate} onSignOut={() => endSession()} />
    <main className="page">
      {view === 'events' && <section className="hero" aria-labelledby="explore-heading">
        <div>
          <h1 id="explore-heading">Find your next<br className="hidden sm:block" /> event.</h1>
          <p>Discover what’s on and reserve your tickets.</p>
          <a href="#upcoming-heading" className="btn btn-primary">Browse events <span aria-hidden="true">↓</span></a>
        </div>
      </section>}
      {notice && <p className="notice" role="status">{notice}</p>}
      {view === 'events' && <section aria-labelledby="upcoming-heading">
        <div className="section-heading">
          <h2 id="upcoming-heading">Upcoming events</h2>
          {result?.items && <p className="muted">{result.items.length} {result.items.length === 1 ? 'event' : 'events'}</p>}
        </div>
        <SearchForm onSearch={(nextQuery) => {
          setQuery(nextQuery)
          setRevision((value) => value + 1)
        }} />
        <RecordList result={result} empty={query ? 'No events match your filters.' : 'There are no upcoming events.'}>
          {(events) => <div className="event-grid">{events.map((event) => <EventCard key={event.id}
            event={event} now={clock} onBook={(target) => openAction('book', target)} />)}</div>}
        </RecordList>
      </section>}
      {view === 'bookings' && <section aria-labelledby="bookings-heading">
        <div className="section-heading"><h1 id="bookings-heading">My bookings</h1></div>
        <RecordList result={result} empty="You haven’t booked any tickets yet.">
          {(bookings) => <div className="record-list">{bookings.map((booking) => <BookingCard key={booking.id}
            booking={booking} now={clock} onCancel={(target) => openAction('cancel', target)} />)}</div>}
        </RecordList>
      </section>}
      {view === 'admin' && <section aria-labelledby="admin-heading">
        <div className="section-heading">
          <h1 id="admin-heading">Manage events</h1>
          <button className="btn btn-primary" onClick={() => openAction('create')}>New event</button>
        </div>
        <RecordList result={result} empty="There are no events to manage.">
          {(events) => <div className="record-list">{events.map((event) => <AdminCard key={event.id}
            event={event} onAction={openAction} />)}</div>}
        </RecordList>
      </section>}
    </main>
    {action && <ActionDialog action={action} onClose={() => setAction(null)} onSubmit={submitAction} />}
  </>
}

createRoot(document.getElementById('root')).render(<App />)
