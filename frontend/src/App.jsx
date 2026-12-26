import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import ErrorBoundary from './components/ErrorBoundary'
import Layout from './components/Layout'
import { api, getToken, setToken } from './lib/api'
import AchievementsPage from './pages/AchievementsPage'
import AnalyticsPage from './pages/AnalyticsPage'
import AssistantPage from './pages/AssistantPage'
import AuthPage from './pages/AuthPage'
import CalendarPage from './pages/CalendarPage'
import DashboardPage from './pages/DashboardPage'
import GuidePage from './pages/GuidePage'
import IntelligenceHubPage from './pages/IntelligenceHubPage'
import KnowledgePage from './pages/KnowledgePage'
import LearningStudioPage from './pages/LearningStudioPage'
import LibraryPage from './pages/LibraryPage'
import PlannerPage from './pages/PlannerPage'
import PlannerToolsPage from './pages/PlannerToolsPage'
import PortfolioPage from './pages/PortfolioPage'
import ProfessorPage from './pages/ProfessorPage'
import RevisionPage from './pages/RevisionPage'
import SettingsPage from './pages/SettingsPage'
import SmartNotesPage from './pages/SmartNotesPage'
import SubjectsPage from './pages/SubjectsPage'
import SyllabusPage from './pages/SyllabusPage'
import TasksPage from './pages/TasksPage'

const VALID_TABS = new Set([
  'dashboard',
  'planner',
  'planner-tools',
  'subjects',
  'smartnotes',
  'tasks',
  'calendar',
  'assistant',
  'professor',
  'studio',
  'intelligence',
  'syllabus',
  'knowledge',
  'revision',
  'analytics',
  'library',
  'achievements',
  'portfolio',
  'guide',
  'settings',
])

function readHashTab() {
  const raw = window.location.hash.replace('#', '').trim().toLowerCase()
  return VALID_TABS.has(raw) ? raw : 'dashboard'
}

export default function App() {
  const [user, setUser] = useState(null)
  const [authChecking, setAuthChecking] = useState(true)
  const [dataLoading, setDataLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [activeTab, setActiveTab] = useState(readHashTab)

  const [subjects, setSubjects] = useState([])
  const [tasks, setTasks] = useState([])
  const [sessions, setSessions] = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [lastPlanBanner, setLastPlanBanner] = useState(null)
  const [toast, setToast] = useState(null)

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type })
    window.clearTimeout(window.__spToastTimer)
    window.__spToastTimer = window.setTimeout(() => setToast(null), 3200)
  }, [])

  const navigateTab = useCallback((tab) => {
    const target = VALID_TABS.has(tab) ? tab : 'dashboard'
    setActiveTab(target)
    if (window.location.hash !== `#${target}`) {
      window.location.hash = target
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  useEffect(() => {
    const onHashChange = () => setActiveTab(readHashTab())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const loadWorkspaceData = useCallback(async (showSpinner = false) => {
    if (showSpinner) setDataLoading(true)
    setLoadError('')
    try {
      const [subjData, taskData, sessData, analyticsData, meData] = await Promise.all([
        api.getSubjects(),
        api.getTasks(),
        api.getSessions(),
        api.getWeeklyAnalytics(),
        api.me(),
      ])
      setSubjects(Array.isArray(subjData) ? subjData : [])
      setTasks(Array.isArray(taskData) ? taskData : [])
      setSessions(Array.isArray(sessData) ? sessData : [])
      setAnalytics(analyticsData || null)
      setUser(meData)
    } catch (err) {
      setLoadError(err?.message || 'Unable to load workspace data from the backend.')
      throw err
    } finally {
      if (showSpinner) setDataLoading(false)
    }
  }, [])

  useEffect(() => {
    const onUnauthorized = () => {
      setUser(null)
      setSubjects([])
      setTasks([])
      setSessions([])
      setAnalytics(null)
      setLoadError('')
    }
    window.addEventListener('studypilot:unauthorized', onUnauthorized)
    return () => window.removeEventListener('studypilot:unauthorized', onUnauthorized)
  }, [])

  useEffect(() => {
    async function init() {
      if (!getToken()) {
        setAuthChecking(false)
        return
      }
      try {
        await loadWorkspaceData(true)
      } catch {
        setToken(null)
        setUser(null)
      } finally {
        setAuthChecking(false)
      }
    }
    init()
  }, [loadWorkspaceData])

  const handleAuthenticated = async (authenticatedUser) => {
    setUser(authenticatedUser)
    navigateTab('dashboard')
    try {
      await loadWorkspaceData(true)
    } catch (err) {
      showToast(err.message || 'Could not load study data', 'error')
    }
  }

  const handleLogout = () => {
    setToken(null)
    setUser(null)
    setSubjects([])
    setTasks([])
    setSessions([])
    setAnalytics(null)
    setLastPlanBanner(null)
    setLoadError('')
    window.location.hash = ''
  }

  const handleGenerate = async (payload) => {
    try {
      const res = await api.generatePlan(payload)
      setLastPlanBanner(res)
      showToast(res.message)
      await loadWorkspaceData()
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const handleReschedule = async (payload) => {
    try {
      const res = await api.reschedulePlan(payload)
      setLastPlanBanner(res)
      showToast('Schedule adaptively updated!')
      await loadWorkspaceData()
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const handleCompleteSession = async (sessionId, completed, confidenceFeedback = null, needsRevision = null) => {
    try {
      const payload = { completed }
      if (confidenceFeedback !== null) payload.confidence_feedback = confidenceFeedback
      if (needsRevision !== null) payload.needs_revision = needsRevision
      await api.completeSession(sessionId, payload)
      showToast(completed ? 'Session marked complete!' : 'Session reopened')
      await loadWorkspaceData()
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center relative">
        <div className="glass-bg-orbs">
          <div className="glass-orb glass-orb-1" />
          <div className="glass-orb glass-orb-2" />
          <div className="glass-orb glass-orb-3" />
        </div>
        <div className="glass-panel rounded-3xl px-8 py-6 flex items-center gap-3 relative z-10">
          <div className="w-5 h-5 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
          <span className="text-sm font-semibold text-slate-700">Launching StudyPilot AI...</span>
        </div>
      </div>
    )
  }

  if (!user) {
    return <AuthPage onAuthenticated={handleAuthenticated} />
  }

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={navigateTab}
      user={user}
      onLogout={handleLogout}
      counts={{
        subjects: subjects.length,
        pendingTasks: tasks.filter((t) => t.status !== 'completed').length,
      }}
    >
      {loadError && (
        <div className="mb-5 glass-card rounded-2xl border-rose-200/80 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-rose-700 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => loadWorkspaceData(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-btn-secondary text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      <ErrorBoundary key={activeTab} onReset={() => loadWorkspaceData(true)}>
        {dataLoading && !analytics ? (
          <div className="glass-card rounded-3xl p-10 flex flex-col items-center justify-center gap-3 text-slate-600">
            <div className="w-6 h-6 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
            <p className="text-sm font-medium">Syncing your adaptive workspace...</p>
          </div>
        ) : (
          <div className="page-enter">
            {activeTab === 'dashboard' && (
              <DashboardPage
                user={user}
                tasks={tasks}
                sessions={sessions}
                analytics={analytics}
                onNavigate={navigateTab}
                onCompleteSession={handleCompleteSession}
              />
            )}
            {activeTab === 'planner' && (
              <PlannerPage
                user={user}
                sessions={sessions}
                onGenerate={handleGenerate}
                onReschedule={handleReschedule}
                onCompleteSession={handleCompleteSession}
                lastPlanBanner={lastPlanBanner}
              />
            )}
            {activeTab === 'planner-tools' && <PlannerToolsPage onToast={showToast} />}
            {activeTab === 'studio' && <LearningStudioPage onToast={showToast} />}
            {activeTab === 'intelligence' && (
              <IntelligenceHubPage subjects={subjects} onRefresh={() => loadWorkspaceData()} onToast={showToast} />
            )}
            {activeTab === 'library' && <LibraryPage onToast={showToast} />}
            {activeTab === 'portfolio' && <PortfolioPage onToast={showToast} />}
            {activeTab === 'subjects' && (
              <SubjectsPage subjects={subjects} onRefresh={() => loadWorkspaceData()} onToast={showToast} />
            )}
            {activeTab === 'smartnotes' && (
              <SmartNotesPage subjects={subjects} onToast={showToast} />
            )}
            {activeTab === 'tasks' && (
              <TasksPage subjects={subjects} tasks={tasks} onRefresh={() => loadWorkspaceData()} onToast={showToast} />
            )}
            {activeTab === 'calendar' && <CalendarPage />}
            {activeTab === 'assistant' && <AssistantPage user={user} />}
            {activeTab === 'professor' && <ProfessorPage onToast={showToast} />}
            {activeTab === 'syllabus' && (
              <SyllabusPage subjects={subjects} onRefresh={() => loadWorkspaceData()} onToast={showToast} />
            )}
            {activeTab === 'knowledge' && <KnowledgePage onNavigate={navigateTab} />}
            {activeTab === 'revision' && <RevisionPage subjects={subjects} onToast={showToast} />}
            {activeTab === 'analytics' && <AnalyticsPage analytics={analytics} onNavigate={navigateTab} />}
            {activeTab === 'achievements' && <AchievementsPage />}
            {activeTab === 'guide' && <GuidePage onNavigate={navigateTab} />}
            {activeTab === 'settings' && (
              <SettingsPage user={user} onRefresh={() => loadWorkspaceData()} onToast={showToast} />
            )}
          </div>
        )}
      </ErrorBoundary>

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl text-sm font-semibold flex items-center gap-2 backdrop-blur-xl border transition-all ${
            toast.type === 'error'
              ? 'bg-rose-600/90 border-rose-300/40 text-white'
              : 'bg-slate-900/88 border-white/20 text-white'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </Layout>
  )
}
