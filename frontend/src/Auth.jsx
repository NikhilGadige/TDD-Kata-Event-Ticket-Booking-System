import { useState } from 'react'
import { api } from './api'

export function Brand() {
  return <span className="brand"><span className="brand-mark" aria-hidden="true" />Gather</span>
}

export function Auth({ onSignIn, message, registering, onModeChange }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const body = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError('')
    try {
      if (registering) await api('/auth/register', { method: 'POST', body })
      onSignIn(await api('/auth/login', { method: 'POST', body }))
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="auth-card" aria-labelledby="auth-heading">
      <h2 id="auth-heading">{registering ? 'Create your account' : 'Sign in to Gather'}</h2>
      {message && <p className="notice" role="status">{message}</p>}
      <form onSubmit={submit} className="grid gap-4">
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Password
          <input name="password" type="password" required maxLength={128}
            minLength={registering ? 8 : 1}
            autoComplete={registering ? 'new-password' : 'current-password'} />
        </label>
        {registering && <p className="muted text-sm">Use at least 8 characters.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-primary" disabled={busy}>
          {registering ? 'Create account' : 'Sign in'}
        </button>
      </form>
      <button className="text-link" type="button" disabled={busy} onClick={() => onModeChange(!registering)}>
        {registering ? 'Back to sign in' : 'Create an account'}
      </button>
    </section>
  )
}
