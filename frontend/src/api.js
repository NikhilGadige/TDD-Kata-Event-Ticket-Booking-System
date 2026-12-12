export class ApiError extends Error {
  constructor(status, detail) {
    let message = `Request failed (${status}).`
    if (typeof detail === 'string') message = detail
    if (Array.isArray(detail)) {
      message = detail.map(({ loc, msg }) => `${loc.slice(1).join(' ') || 'Request'}: ${msg}`).join(' ')
    }
    super(message)
    this.status = status
  }
}

export async function api(path, { token, method = 'GET', body, signal } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  let response
  try {
    response = await fetch(`/api${path}`, { method, headers, body: JSON.stringify(body), signal })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new Error('Could not reach the booking service. Try again.')
  }
  if (response.status === 204) return null
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new ApiError(response.status, payload?.detail)
  return payload
}
