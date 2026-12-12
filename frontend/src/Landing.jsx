import { useState } from 'react'
import { Auth, Brand } from './Auth'
import { eventCategories } from './categories'

const steps = [
  ['Find an event', 'Search by name, venue, category, date or price to see what’s coming up.'],
  ['Choose your tickets', 'Pick a ticket quantity and review the total before confirming.'],
  ['Manage your booking', 'Find your reservations in My bookings and cancel eligible tickets before the event starts.'],
]

const questions = [
  ['Do I need an account?', 'Yes. Sign in or create an account to browse events and book tickets.'],
  ['What happens when an event sells out?', 'Booking closes when seats run out. If more seats become available, booking opens again.'],
  ['When can I cancel a booking?', 'You can cancel a confirmed booking before its event starts.'],
  ['Where can I see my bookings?', 'Open My bookings to see your confirmed and cancelled reservations and their original totals.'],
]

export function Landing({ onSignIn, message }) {
  const [registering, setRegistering] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState(null)

  function openAccess(register = false, category = null) {
    setRegistering(register)
    setSelectedCategory(category)
  }

  const navLinks = <>
    <a href="#event-categories">Categories</a>
    <a href="#how-it-works">How it works</a>
    <a href="#questions">FAQs</a>
    <a href="#access" onClick={() => openAccess()}>Sign in</a>
  </>

  return <>
    <header className="site-header">
      <div className="public-header">
        <a href="#" aria-label="Gather home"><Brand /></a>
        <nav className="public-links" aria-label="Site navigation">{navLinks}</nav>
        <details className="public-menu">
          <summary>Menu</summary>
          <nav aria-label="Mobile site navigation" onClick={(event) => {
            if (event.target.closest('a')) event.currentTarget.parentElement.open = false
          }}>{navLinks}</nav>
        </details>
      </div>
    </header>
    <main className="landing">
      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="landing-intro">
          <h1 id="landing-title">Good nights <span>start here.</span></h1>
          <p>Find live events, book your tickets, and keep every reservation in one place.</p>
          <div className="landing-actions">
            <a className="btn btn-primary" href="#event-categories">Find events <span aria-hidden="true">↓</span></a>
            <a className="btn btn-secondary" href="#how-it-works">How it works</a>
          </div>
        </div>
        <figure className="landing-frame">
          <img src="/stage.png" alt="A live audience facing a stage lit in blue and violet" fetchPriority="high" />
          <figcaption className="ticket-preview">
            <span className="ticket-label">Sample ticket</span>
            <strong>Midnight Jazz Society</strong>
            <span>General admission · 1 ticket</span>
          </figcaption>
        </figure>
      </section>

      <section className="landing-section category-section" id="event-categories" aria-labelledby="category-heading">
        <div className="landing-section-heading">
          <h2 id="category-heading">Find your kind of event</h2>
          <a className="text-link" href="#access" onClick={() => openAccess()}>Browse all events <span aria-hidden="true">↗</span></a>
        </div>
        <div className="category-gallery">
          {eventCategories.map((category) => <a key={category.value}
            className={`category-tile ${category.artwork}`} href="#access"
            aria-label={`Explore ${category.label.toLowerCase()}`} onClick={() => openAccess(true, category)}>
            <span className="category-photo" aria-hidden="true" />
            <span className="category-copy">
              <strong>{category.label}</strong>
              <span className="category-detail">{category.detail}</span>
            </span>
            <span className="category-arrow" aria-hidden="true">↗</span>
          </a>)}
        </div>
      </section>

      <section className="landing-section" id="how-it-works" aria-labelledby="steps-heading">
        <div className="landing-section-heading">
          <h2 id="steps-heading">A seat in three steps</h2>
          <a className="text-link" href="#access" onClick={() => openAccess(true)}>Create your account <span aria-hidden="true">↗</span></a>
        </div>
        <ol className="steps">
          {steps.map(([title, description], index) => <li key={title}>
            <span className="step-number" aria-hidden="true">{index + 1}</span>
            <h3>{title}</h3>
            <p>{description}</p>
          </li>)}
        </ol>
      </section>

      <div className="access-layout landing-section" id="access">
        <div>
          <h2>{selectedCategory ? `Explore ${selectedCategory.label.toLowerCase()}` : 'Your next event awaits.'}</h2>
          <p>{selectedCategory ? 'Sign in or create an account to see upcoming events in this category.'
            : 'Use your account to discover upcoming events and keep track of your tickets.'}</p>
        </div>
        <Auth key={registering ? 'register' : 'login'} onSignIn={(session) => onSignIn(session, selectedCategory?.value)}
          message={message}
          registering={registering} onModeChange={setRegistering} />
      </div>

      <section className="landing-section question-layout" id="questions" aria-labelledby="questions-heading">
        <h2 id="questions-heading">Booking questions</h2>
        <div className="questions">
          {questions.map(([question, answer]) => <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>)}
        </div>
      </section>
    </main>
    <footer className="landing-footer">
      <a href="#" aria-label="Gather home"><Brand /></a>
      <a className="text-link" href="#access" onClick={() => openAccess()}>Sign in</a>
    </footer>
  </>
}
