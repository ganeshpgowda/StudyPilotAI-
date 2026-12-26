import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Brain,
  Briefcase,
  Calendar,
  CalendarClock,
  CheckSquare,
  Compass,
  FileSearch,
  GraduationCap,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Mic,
  Moon,
  NotebookPen,
  Search,
  Settings,
  Sparkles,
  Sun,
  Wand2,
  Wrench,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'

const NAV_GROUPS = [
  {
    label: 'WORKSPACE',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'planner', label: 'Adaptive Planner', icon: CalendarClock, badge: 'Core' },
      { id: 'planner-tools', label: 'Planner Tools', icon: Wrench },
      { id: 'subjects', label: 'Subjects & Topics', icon: BookOpen },
      { id: 'smartnotes', label: 'SmartNotes', icon: NotebookPen },
      { id: 'tasks', label: 'Tasks & Deadlines', icon: CheckSquare },
      { id: 'calendar', label: 'Academic Calendar', icon: Calendar },
    ],
  },
  {
    label: 'AI INTELLIGENCE',
    items: [
      { id: 'assistant', label: 'AI Chatbot', icon: Sparkles, badge: 'Voice' },
      { id: 'professor', label: 'AI Professor', icon: GraduationCap, badge: 'Agent' },
      { id: 'studio', label: 'Learning Studio', icon: Wand2 },
      { id: 'intelligence', label: 'Intelligence Hub', icon: Activity },
      { id: 'syllabus', label: 'Syllabus Analyzer', icon: FileSearch },
      { id: 'knowledge', label: 'Knowledge Gaps', icon: Brain },
      { id: 'revision', label: 'Revision Centre', icon: Layers },
    ],
  },
  {
    label: 'INSIGHTS',
    items: [
      { id: 'analytics', label: 'Learning Analytics', icon: BarChart3 },
      { id: 'library', label: 'Journal & Library', icon: Library },
      { id: 'achievements', label: 'Achievements', icon: Award },
      { id: 'portfolio', label: 'Academic Portfolio', icon: Briefcase },
    ],
  },
  {
    label: 'PREFERENCES',
    items: [
      { id: 'guide', label: 'How to Use (Guide)', icon: HelpCircle, badge: 'Guide' },
      { id: 'settings', label: 'Settings and Profile', icon: Settings },
    ],
  },
]

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items)

export default function Layout({ activeTab, onTabChange, user, onLogout, children }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [searchText, setSearchText] = useState('')
  const [darkMode, setDarkMode] = useState(() => document.documentElement.classList.contains('dark'))
  const notifRef = useRef(null)

  const toggleDarkMode = () => {
    const next = !darkMode
    setDarkMode(next)
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('sp_theme', next ? 'dark' : 'light')
  }

  useEffect(() => {
    api
      .getNotifications()
      .then((res) => setNotifications(res.notifications || []))
      .catch(() => {})
  }, [activeTab])

  useEffect(() => {
    const onClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  const handleSelect = (id) => {
    onTabChange(id)
    setMobileOpen(false)
  }

  const activeItem = ALL_ITEMS.find((i) => i.id === activeTab) || ALL_ITEMS[0]

  const filteredMatches = searchText.trim()
    ? ALL_ITEMS.filter((i) => i.label.toLowerCase().includes(searchText.trim().toLowerCase()))
    : []

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden relative flex">
      {/* Ambient Liquid Glass Orbs */}
      <div className="glass-bg-orbs" aria-hidden="true">
        <div className="glass-orb glass-orb-1" />
        <div className="glass-orb glass-orb-2" />
        <div className="glass-orb glass-orb-3" />
        {/* Giant Rotating StudyPilot AI Background Watermark */}
        <div className="absolute inset-0 flex items-center justify-center lg:pl-[250px]">
          <Compass
            strokeWidth={0.7}
            className="w-[520px] h-[520px] sm:w-[640px] sm:h-[640px] text-[#5145D8]/10 animate-[spin_32s_linear_infinite]"
          />
        </div>
      </div>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/25 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* 250px Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[250px] glass-panel border-r border-white/70 flex flex-col transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 shrink-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-[72px] px-5 flex items-center justify-between border-b border-white/60 shrink-0">
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="w-9 h-9 rounded-[10px] glass-btn-primary flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5 animate-[spin_8s_linear_infinite]" />
            </div>
            <div>
              <div className="font-extrabold text-[#172033] text-[15px] leading-tight tracking-tight">
                StudyPilot <span className="text-[#5145D8]">AI</span>
              </div>
              <div className="text-[11px] text-slate-500 font-medium">Adaptive Academic OS</div>
            </div>
          </button>
          <button
            type="button"
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-white/70"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto" aria-label="Main navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const active = activeTab === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => handleSelect(item.id)}
                      className={`nav-item-3d w-full flex items-center justify-between px-2.5 py-2 rounded-[10px] text-[13px] font-semibold transition-all duration-150 border ${
                        active
                          ? 'glass-nav-active'
                          : 'border-transparent text-slate-600 hover:bg-white/50 hover:text-[#172033]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="nav-item-icon shrink-0">
                          <Icon
                            className={`w-[16px] h-[16px] shrink-0 ${
                              active ? 'text-[#5145D8]' : 'text-slate-400'
                            }`}
                          />
                        </span>
                        <span className="nav-item-label truncate">{item.label}</span>
                      </span>
                      {item.badge && (
                        <span
                          className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full shrink-0 ${
                            item.badge === 'Voice'
                              ? 'bg-[#2695F5]/12 text-[#2695F5]'
                              : active
                                ? 'bg-[#5145D8] text-white'
                                : 'bg-[#5145D8]/10 text-[#5145D8]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom User Profile */}
        <div className="p-3 border-t border-white/60 shrink-0">
          <div className="glass-subcard rounded-xl p-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleSelect('settings')}
              className="flex items-center gap-2.5 min-w-0 text-left flex-1"
            >
              <div className="w-8 h-8 rounded-full glass-btn-primary text-xs font-bold flex items-center justify-center shrink-0">
                {(user?.name || 'S').slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#172033] truncate">{user?.name}</div>
                <div className="text-[10px] text-slate-500 truncate">{user?.daily_study_hours ?? 2}h / day cap</div>
              </div>
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-[#DC5268] hover:bg-white/80 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:h-screen lg:overflow-hidden relative z-10">
        {/* 72px Unified Header */}
        <header className="sticky top-0 lg:static shrink-0 z-30 h-[72px] glass-panel border-b border-white/65 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-[10px] text-slate-600 hover:bg-white/70"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-[#172033] truncate">{activeItem.label}</div>
              <div className="text-[11px] text-slate-500 hidden sm:block">
                StudyPilot AI • Adaptive Academic OS
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Quick Jump Search */}
            <div className="relative hidden md:block w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Jump to module..."
                className="w-full pl-9 pr-3 py-2 text-xs glass-input"
              />
              {filteredMatches.length > 0 && (
                <div className="absolute top-full mt-1.5 inset-x-0 glass-panel rounded-xl p-1.5 shadow-xl z-40">
                  {filteredMatches.slice(0, 6).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        handleSelect(m.id)
                        setSearchText('')
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-[#172033] hover:bg-white/80 flex items-center gap-2"
                    >
                      <m.icon className="w-3.5 h-3.5 text-[#5145D8]" />
                      {m.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Night / Day Mode Toggle */}
            <button
              type="button"
              onClick={toggleDarkMode}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Night Mode'}
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Night Mode'}
              className="p-2.5 rounded-[10px] glass-btn-secondary text-slate-700 hover:text-[#5145D8]"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Quick Voice Assistant Button */}
            <button
              type="button"
              onClick={() => handleSelect('assistant')}
              title="Open Voice-Based AI Chatbot"
              className="p-2.5 rounded-[10px] glass-btn-secondary text-[#5145D8] hover:text-[#6D5CE7] relative"
            >
              <Mic className="w-4 h-4" />
            </button>

            {/* Notifications Bell */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                title="Academic Reminders"
                className="p-2.5 rounded-[10px] glass-btn-secondary text-slate-700 relative"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#DC5268] text-white text-[9px] font-bold flex items-center justify-center">
                    {Math.min(9, notifications.length)}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 glass-panel rounded-2xl p-3 shadow-2xl z-50">
                  <div className="px-2 pb-2 border-b border-white/60 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#172033]">Reminders</span>
                    <span className="text-[10px] font-bold text-[#5145D8]">{notifications.length} active</span>
                  </div>
                  <div className="mt-2 space-y-1.5 max-h-72 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-6">No urgent reminders right now.</p>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="p-2.5 rounded-xl glass-subcard">
                          <div className="text-xs font-bold text-[#172033]">{n.title}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{n.message}</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content (independent scroll container so header never overlaps!) */}
        <main className="flex-1 lg:overflow-y-auto p-5 sm:p-6">
          <div className="max-w-[1440px] w-full mx-auto space-y-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
