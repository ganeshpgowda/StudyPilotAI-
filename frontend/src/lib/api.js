const TOKEN_KEY = 'studypilot_token'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_KEY)
  }
}

async function request(path, options = {}) {
  const token = getToken()
  const isFormData = options.body instanceof FormData
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const res = await fetch(path, {
    ...options,
    headers,
  })

  if (res.status === 401 && path !== '/api/auth/login' && path !== '/api/auth/register') {
    setToken(null)
    window.dispatchEvent(new Event('studypilot:unauthorized'))
  }

  let data = null
  try {
    data = await res.json()
  } catch {
    data = null
  }

  if (!res.ok) {
    const message = data?.detail || `Request failed (${res.status})`
    throw new Error(typeof message === 'string' ? message : 'Request failed')
  }
  return data
}

export const api = {
  // Auth
  register: (payload) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/api/auth/me'),
  updateSettings: (payload) => request('/api/auth/settings', { method: 'PATCH', body: JSON.stringify(payload) }),

  // Subjects & Topics
  getSubjects: () => request('/api/subjects'),
  createSubject: (payload) => request('/api/subjects', { method: 'POST', body: JSON.stringify(payload) }),
  deleteSubject: (id) => request(`/api/subjects/${id}`, { method: 'DELETE' }),
  createTopic: (payload) => request('/api/topics', { method: 'POST', body: JSON.stringify(payload) }),
  updateTopic: (id, payload) => request(`/api/topics/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteTopic: (id) => request(`/api/topics/${id}`, { method: 'DELETE' }),

  // Tasks
  getTasks: () => request('/api/tasks'),
  createTask: (payload) => request('/api/tasks', { method: 'POST', body: JSON.stringify(payload) }),
  updateTask: (id, payload) => request(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteTask: (id) => request(`/api/tasks/${id}`, { method: 'DELETE' }),

  // Planner & Sessions
  getSessions: () => request('/api/sessions'),
  generatePlan: (payload) => request('/api/planner/generate', { method: 'POST', body: JSON.stringify(payload) }),
  reschedulePlan: (payload) => request('/api/planner/reschedule', { method: 'POST', body: JSON.stringify(payload) }),
  completeSession: (id, payload) =>
    request(`/api/sessions/${id}/complete`, { method: 'PATCH', body: JSON.stringify(payload) }),

  // Analytics & Assistant
  getWeeklyAnalytics: () => request('/api/analytics/weekly'),
  chatAssistant: (message) => request('/api/assistant/chat', { method: 'POST', body: JSON.stringify({ message }) }),
  getAssistantHistory: () => request('/api/v1/assistant/history'),
  clearAssistantHistory: () => request('/api/v1/assistant/history', { method: 'DELETE' }),

  // v1 Extended Modules
  getCalendarEvents: () => request('/api/v1/calendar'),
  getSyllabi: () => request('/api/v1/syllabus'),
  uploadSyllabus: (formData) => request('/api/v1/syllabus/upload', { method: 'POST', body: formData }),
  importSyllabusTopics: (docId, payload) =>
    request(`/api/v1/syllabus/${docId}/import`, { method: 'POST', body: JSON.stringify(payload) }),
  getKnowledgeGaps: () => request('/api/v1/knowledge'),
  getRevisionItems: () => request('/api/v1/revision'),
  createRevisionItem: (payload) => request('/api/v1/revision', { method: 'POST', body: JSON.stringify(payload) }),
  reviewRevisionItem: (id, rating) =>
    request(`/api/v1/revision/${id}/review`, { method: 'POST', body: JSON.stringify({ rating }) }),
  deleteRevisionItem: (id) => request(`/api/v1/revision/${id}`, { method: 'DELETE' }),
  getAssessments: () => request('/api/v1/assessment'),
  createAssessment: (payload) => request('/api/v1/assessment', { method: 'POST', body: JSON.stringify(payload) }),
  submitAttempt: (id, answers) =>
    request(`/api/v1/assessment/${id}/attempt`, { method: 'POST', body: JSON.stringify({ answers }) }),
  getAchievements: () => request('/api/v1/achievements'),
  getNotifications: () => request('/api/v1/notifications'),

  // Suite (40 Features)
  simplifyConcept: (topic, level) =>
    request('/api/v1/suite/simplify', { method: 'POST', body: JSON.stringify({ topic, level }) }),
  generateMindMap: (topic) =>
    request('/api/v1/suite/mindmap', { method: 'POST', body: JSON.stringify({ topic }) }),
  explainCode: (code, language) =>
    request('/api/v1/suite/code-explain', { method: 'POST', body: JSON.stringify({ code, language }) }),
  convertNotes: (text, mode) =>
    request('/api/v1/suite/convert-notes', { method: 'POST', body: JSON.stringify({ text, mode }) }),
  decomposeGoal: (payload) =>
    request('/api/v1/suite/decompose-goal', { method: 'POST', body: JSON.stringify(payload) }),
  getIntelligenceOverview: () => request('/api/v1/suite/intelligence-overview'),
  simulateLoad: (dailyHours, days) =>
    request(`/api/v1/suite/simulate-load?daily_hours=${dailyHours}&days=${days}`),
  askDocuments: (question) =>
    request('/api/v1/suite/docs/ask', { method: 'POST', body: JSON.stringify({ question }) }),
  compareDocuments: (payload) =>
    request('/api/v1/suite/docs/compare', { method: 'POST', body: JSON.stringify(payload) }),
  getDocsInsights: () => request('/api/v1/suite/docs/insights'),
  getPlannerTools: () => request('/api/v1/suite/planner-tools'),
  breakdownTask: (title, estimatedHours) =>
    request('/api/v1/suite/breakdown-task', { method: 'POST', body: JSON.stringify({ title, estimated_hours: estimatedHours }) }),
  academicSearch: (q) => request(`/api/v1/suite/search?q=${encodeURIComponent(q)}`),
  getJournal: () => request('/api/v1/suite/journal'),
  createJournal: (payload) =>
    request('/api/v1/suite/journal', { method: 'POST', body: JSON.stringify(payload) }),
  deleteJournal: (id) => request(`/api/v1/suite/journal/${id}`, { method: 'DELETE' }),
  getBookmarks: () => request('/api/v1/suite/bookmarks'),
  createBookmark: (payload) =>
    request('/api/v1/suite/bookmarks', { method: 'POST', body: JSON.stringify(payload) }),
  deleteBookmark: (id) => request(`/api/v1/suite/bookmarks/${id}`, { method: 'DELETE' }),
  getPortfolio: () => request('/api/v1/suite/portfolio'),
  createPortfolio: (payload) =>
    request('/api/v1/suite/portfolio', { method: 'POST', body: JSON.stringify(payload) }),
  deletePortfolio: (id) => request(`/api/v1/suite/portfolio/${id}`, { method: 'DELETE' }),

  // AI Professor
  professorTeach: (payload) =>
    request('/api/v1/professor/teach', { method: 'POST', body: JSON.stringify(payload) }),
  professorDoubt: (payload) =>
    request('/api/v1/professor/doubt', { method: 'POST', body: JSON.stringify(payload) }),
  professorDebug: (payload) =>
    request('/api/v1/professor/debug', { method: 'POST', body: JSON.stringify(payload) }),
  professorCheckpoint: (payload) =>
    request('/api/v1/professor/checkpoint', { method: 'POST', body: JSON.stringify(payload) }),

  // SmartNotes
  getSmartNotes: (noteType = '') =>
    request(`/api/v1/smartnotes${noteType ? `?note_type=${encodeURIComponent(noteType)}` : ''}`),
  generateSmartNote: (payload) =>
    request('/api/v1/smartnotes/generate', { method: 'POST', body: JSON.stringify(payload) }),
  deleteSmartNote: (id) => request(`/api/v1/smartnotes/${id}`, { method: 'DELETE' }),
}
