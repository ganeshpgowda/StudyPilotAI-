import { AlertTriangle, CalendarCheck, Scissors, Search, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'

export default function PlannerToolsPage({ onToast }) {
  const [tools, setTools] = useState(null)
  const [taskTitle, setTaskTitle] = useState('Database Normalization Report')
  const [taskHours, setTaskHours] = useState(4)
  const [steps, setSteps] = useState(null)

  const [query, setQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])

  useEffect(() => {
    api.getPlannerTools().then(setTools).catch(() => {})
  }, [])

  const handleBreakdown = async (e) => {
    e.preventDefault()
    try {
      setSteps(await api.breakdownTask(taskTitle, Number(taskHours)))
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  const handleSearch = async (e) => {
    e.preventDefault()
    if (!query.trim()) return
    try {
      const res = await api.academicSearch(query)
      setSearchResults(res.results || [])
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="glass-card p-6">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#16A085] bg-[#16A085]/10 px-2.5 py-1 rounded-full mb-2">
          <Sparkles className="w-3 h-3" /> AI Powered
        </div>
        <h1 className="text-2xl font-extrabold text-[#172033] tracking-tight">Smart Planner Tools</h1>
        <p className="text-sm text-slate-600 mt-1">
          Daily briefing, flexibility score, deadline conflict detection, smart task breakdown, and cross-workspace academic search.
        </p>
      </div>

      {/* & */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 glass-card p-6">
          <div className="text-xs font-bold uppercase tracking-wider text-[#5145D8] flex items-center gap-1.5">
            <CalendarCheck className="w-3.5 h-3.5" /> Automatic Daily Briefing
          </div>
          <p className="text-base font-bold text-[#172033] mt-2">
            {tools?.daily_briefing?.message || 'Loading briefing...'}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            Date: {tools?.daily_briefing?.date} • {tools?.daily_briefing?.session_count ?? 0} session(s) • {tools?.daily_briefing?.total_hours ?? 0}h scheduled
          </p>
        </div>

        <div className="glass-card p-6 flex flex-col justify-center">
          <div className="text-xs font-bold uppercase tracking-wider text-[#16A085]">Schedule Flexibility</div>
          <div className="text-4xl font-extrabold text-[#172033] tabular-nums mt-1">
            {tools?.flexibility_score ?? 0}%
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {tools?.scheduled_week_hours ?? 0}h / {tools?.week_capacity_hours ?? 0}h weekly cap used
          </div>
        </div>
      </div>

      {/* & */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6 space-y-4">
          <h2 className="text-base font-extrabold text-[#172033] flex items-center gap-2">
            <Scissors className="w-4 h-4 text-[#5145D8]" /> Smart Task Breakdown
          </h2>
          <form onSubmit={handleBreakdown} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} required className="sm:col-span-2 px-3 py-2 glass-input text-sm" />
            <input type="number" step={0.5} min={0.5} max={40} value={taskHours} onChange={(e) => setTaskHours(e.target.value)} className="px-3 py-2 glass-input text-sm tabular-nums" />
            <button type="submit" className="py-2 glass-btn-primary text-xs font-bold">Split</button>
          </form>
          {steps && (
            <div className="space-y-2">
              {steps.steps.map((s) => (
                <div key={s.step} className="glass-subcard rounded-xl p-3 flex justify-between text-xs">
                  <span className="font-semibold text-[#172033]">{s.step}. {s.label}</span>
                  <span className="font-bold text-[#5145D8] tabular-nums">{s.hours}h</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card p-6 space-y-3">
          <h2 className="text-base font-extrabold text-[#172033] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#D99027]" /> Deadline Conflict Detector
          </h2>
          {(tools?.conflicts || []).length === 0 ? (
            <div className="glass-subcard rounded-xl p-6 text-center text-xs font-semibold text-[#16A085]">
              No overlapping deadlines detected! Your schedule is evenly spaced.
            </div>
          ) : (
            <div className="space-y-2">
              {tools.conflicts.map((c) => (
                <div key={c.date} className="p-3.5 rounded-xl bg-[#D99027]/12 border border-[#D99027]/30 text-xs">
                  <div className="font-extrabold text-[#172033]">{c.date} ({c.tasks.length} tasks due)</div>
                  <div className="text-slate-700 mt-1">{c.tasks.join(' • ')}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* #32: Personal Academic Search */}
      <div className="glass-card p-6 space-y-4">
        <h2 className="text-base font-extrabold text-[#172033] flex items-center gap-2">
          <Search className="w-4 h-4 text-[#2695F5]" /> Personal Academic Search
        </h2>
        <form onSubmit={handleSearch} className="flex gap-2.5">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search across subjects, topics, tasks, bookmarks, journal, and PDFs..." className="flex-1 px-4 py-2.5 glass-input text-sm" />
          <button type="submit" className="px-5 py-2.5 glass-btn-primary text-sm font-bold">Search</button>
        </form>
        {searchResults.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {searchResults.map((r, i) => (
              <div key={i} className="glass-subcard rounded-xl p-3">
                <span className="text-[10px] font-bold uppercase text-[#5145D8]">{r.type}</span>
                <div className="text-xs font-bold text-[#172033] mt-0.5">{r.title}</div>
                <div className="text-[11px] text-slate-500">{r.meta}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
