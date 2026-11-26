const TOKEN_KEY = 'envsync.token'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  const authToken = token ?? getToken()
  if (authToken) headers.Authorization = `Bearer ${authToken}`

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  let payload = null
  const text = await res.text()
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = { error: 'Unexpected server response' }
    }
  }

  if (!res.ok) {
    const error = new Error(payload?.error || `Request failed (${res.status})`)
    error.status = res.status
    throw error
  }
  return payload
}

export const api = {
  register: (data) => request('/auth/register', { method: 'POST', body: data }),
  login: (data) => request('/auth/login', { method: 'POST', body: data }),
  me: () => request('/auth/me'),

  getWorkspace: () => request('/workspace'),
  createProject: (data) => request('/projects', { method: 'POST', body: data }),
  updateProject: (id, data) => request(`/projects/${id}`, { method: 'PATCH', body: data }),
  deleteProject: (id) => request(`/projects/${id}`, { method: 'DELETE' }),

  createEnvironment: (projectId, data) =>
    request(`/projects/${projectId}/environments`, { method: 'POST', body: data }),
  deleteEnvironment: (id) => request(`/environments/${id}`, { method: 'DELETE' }),

  getSecrets: (environmentId) => request(`/environments/${environmentId}/secrets`),
  putSecrets: (environmentId, secrets) =>
    request(`/environments/${environmentId}/secrets`, { method: 'PUT', body: { secrets } }),
  deleteSecret: (id) => request(`/secrets/${id}`, { method: 'DELETE' }),

  getSchema: (projectId) => request(`/projects/${projectId}/schema`),
  putSchema: (projectId, schema) =>
    request(`/projects/${projectId}/schema`, { method: 'PUT', body: { schema } }),

  getLogs: () => request('/logs'),
  log: (data) => request('/logs', { method: 'POST', body: data }),
}
