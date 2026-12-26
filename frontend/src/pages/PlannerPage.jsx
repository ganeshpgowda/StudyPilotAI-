import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Wand2,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  difficultyBadge,
  formatDayHeader,
  formatTime,
  priorityBadge,
  toLocalDateKey,
} from '../lib/format'

export default function PlannerPage({
  user,
  sessions,
  onGenerate,
  onReschedule,
  onCompleteSession,
  lastPlanBanner,
}) {
  const [dailyHours, setDailyHours] = useState(user?.daily_study_hours ?? 2)
  const [days, setDays] = useState(7)
  const [startHour, setStartHour] = useState(user?.preferred_start_hour ?? 18)
  const [busy, setBusy] = useState(false)
  const [feedbackModal, setFeedbackModal] = useState(null)
  const [confidence, setConfidence] = useState(3)

  useEffect(() => {
    if (typeof user?.daily_study_hours === 'number') setDailyHours(user.daily_study_hours)
    if (typeof user?.preferred_start_hour === 'number') setStartHour(user.preferred_start_hour)
  }, [user?.daily_study_hours, user?.preferred_start_hour])

  const groupedDays = useMemo(() => {
    const map = new Map()
    const sorted = [...sessions].sort((a, b) => new Date(a.start_time) - new Date(b.start_time))
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    for (let i = 0; i < days; i++) {
      const d = new Date(today)
      d.setDate(today.getDate() + i)
      map.set(toLocalDateKey(d.toISOString()), [])
    }

    for (const s of sorted) {
      const key = toLocalDateKey(s.start_time)
      if (!map.has(key)) {
        const sDate = new Date(`${key}T00:00:00`)
        const diff = (sDate - today) / (1000 * 60 * 60 * 24)
        if (diff < -2) continue
        map.set(key, [])
      }
      map.get(key).push(s)
    }

    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b))
  }, [sessions, days])

  const handleGenerate = async () => {
    setBusy(true)
    try {
      await onGenerate({
        daily_hours: Number(dailyHours),
        days: Number(days),
        preferred_start_hour: Number(startHour),
      })
    } finally {
      setBusy(false)
    }
  }

  const handleRebalance = async (missedSessionId = null) => {
    setBusy(true)
    try {
      await onReschedule({
        missed_session_id: missedSessionId,
        daily_hours: Number(dailyHours),
        days: Number(days),
        preferred_start_hour: Number(startHour),
        reason: missedSessionId ? 'Marked incomplete by student' : 'Manual adaptive rebalance',
      })
    } finally {
      setBusy(false)
    }
  }

  const submitCompletion = async () => {
    if (!feedbackModal) return
    setBusy(true)
    try {
      await onCompleteSession(feedbackModal.id, true, confidence, confidence <= 2)
      setFeedbackModal(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel rounded-3xl p-6">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-700 glass-subcard px-3 py-1 rounded-full mb-2">
          <Sparkles className="w-3 h-3" />
          Core Innovation — Adaptive Study Planner
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Adaptive Timetable
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-2xl">
          Mark any session as missed to watch task priorities recalculate and remaining hours rebalance without exceeding your daily cap.
        </p>
      </div>

      {/* Glass Controls Toolbar */}
      <div className="glass-card rounded-3xl p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              Daily Cap: <span className="text-indigo-600 tabular-nums">{dailyHours}h / day</span>
            </label>
            <input
              type="range"
              min={0.5}
              max={8}
              step={0.5}
              value={dailyHours}
              onChange={(e) => setDailyHours(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Planning Window</label>
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl glass-input text-sm font-medium"
            >
              <option value={5}>Next 5 days</option>
              <option value={7}>Next 7 days</option>
              <option value={10}>Next 10 days</option>
              <option value={14}>Next 14 days</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Start Time</label>
            <select
              value={startHour}
              onChange={(e) => setStartHour(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl glass-input text-sm font-medium"
            >
              {[6, 7, 8, 9, 14, 16, 17, 18, 19, 20].map((h) => (
                <option key={h} value={h}>
                  {h > 12 ? `${h - 12}:00 PM` : h === 12 ? '12:00 PM' : `${h}:00 AM`}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl glass-btn-primary text-sm font-bold disabled:opacity-60"
          >
            <Wand2 className="w-4 h-4" />
            Generate Plan
          </button>

          <button
            type="button"
            onClick={() => handleRebalance(null)}
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl glass-btn-teal text-sm font-bold disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
            Rebalance
          </button>
        </div>
      </div>

      {/* Live Rebalance Explanation Banner */}
      {lastPlanBanner && (
        <div className="glass-panel rounded-3xl p-4 sm:p-5 border-indigo-200/80 flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-2xl glass-btn-primary flex items-center justify-center shrink-0 mt-0.5">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="text-sm text-slate-800 flex-1">
            <p className="font-bold text-slate-900">{lastPlanBanner.message}</p>
            {lastPlanBanner.priority_updates?.length > 0 && (
              <p className="text-xs text-slate-600 mt-1">
                Priority updated:{' '}
                {lastPlanBanner.priority_updates
                  .slice(0, 3)
                  .map((u) => `${u.title} (${u.old_priority} → ${u.new_priority})`)
                  .join(', ')}
                .
              </p>
            )}
            {lastPlanBanner.overflow_tasks?.length > 0 && (
              <p className="text-xs text-amber-800 mt-1.5 font-medium flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                Overflow: {lastPlanBanner.overflow_tasks.map((o) => `${o.title} (${o.unscheduled_hours}h)`).join(', ')}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Day Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {groupedDays.map(([dateKey, daySessions]) => {
          const totalUsed = daySessions.reduce((acc, s) => acc + Number(s.duration || 0), 0)
          const pct = Math.min(100, Math.round((totalUsed / Math.max(0.5, dailyHours)) * 100))
          const isOver = totalUsed > dailyHours + 0.01

          return (
            <div key={dateKey} className="glass-card glass-card-hover rounded-3xl p-5 flex flex-col">
              <div className="flex items-center justify-between mb-3.5">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">{formatDayHeader(dateKey)}</h3>
                  <p className="text-[11px] font-medium text-slate-500 tabular-nums">{dateKey}</p>
                </div>
                <div className="text-right">
                  <span className={`text-xs font-extrabold tabular-nums ${isOver ? 'text-rose-600' : 'text-slate-800'}`}>
                    {totalUsed.toFixed(1).replace(/\.0$/, '')}h / {dailyHours}h
                  </span>
                  <div className="w-24 h-1.5 bg-white/70 rounded-full overflow-hidden mt-1 border border-white/80">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isOver
                          ? 'bg-rose-500'
                          : pct >= 90
                            ? 'bg-gradient-to-r from-indigo-600 to-sky-500'
                            : 'bg-gradient-to-r from-teal-500 to-cyan-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 flex-1">
                {daySessions.length === 0 ? (
                  <div className="h-24 rounded-2xl glass-subcard border-dashed flex flex-col items-center justify-center text-slate-400 text-xs font-medium">
                    <CalendarClock className="w-4 h-4 mb-1" />
                    Available study buffer
                  </div>
                ) : (
                  daySessions.map((session) => (
                    <div
                      key={session.id}
                      className={`rounded-2xl border p-3.5 transition-all ${
                        session.completed
                          ? 'bg-emerald-500/8 border-emerald-200/70'
                          : 'glass-subcard'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: session.subject_color }}
                          />
                          <span className="text-[11px] font-bold text-slate-700">
                            {session.subject_name}
                          </span>
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${priorityBadge(session.priority)}`}>
                            P {session.priority.toFixed(0)}
                          </span>
                          {session.rescheduled_count > 0 && !session.completed && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-500/12 text-indigo-700 border border-indigo-200/60">
                              Shifted
                            </span>
                          )}
                        </div>
                        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${difficultyBadge(session.difficulty)}`}>
                          {session.difficulty}
                        </span>
                      </div>

                      <p className={`text-sm font-bold mt-2 leading-snug ${session.completed ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                        {session.task_title}
                      </p>

                      <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500 mt-1 tabular-nums">
                        <Clock className="w-3 h-3" />
                        <span>{formatTime(session.start_time)}</span>
                        <span>•</span>
                        <span>{session.duration}h</span>
                        <span>•</span>
                        <span className="truncate">{session.topic_name}</span>
                      </div>

                      <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-white/60">
                        {session.completed ? (
                          <button
                            type="button"
                            onClick={() => onCompleteSession(session.id, false)}
                            className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Done
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setConfidence(3)
                                setFeedbackModal(session)
                              }}
                              className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-xl glass-btn-secondary text-xs font-bold hover:border-emerald-300 hover:text-emerald-700"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Complete
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRebalance(session.id)}
                              disabled={busy}
                              className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-xl bg-amber-500/12 border border-amber-300/70 text-amber-800 text-xs font-bold hover:bg-amber-500/20 disabled:opacity-60"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Missed / Shift
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Liquid Glass Completion Feedback Modal */}
      {feedbackModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-lg font-extrabold text-slate-900">Complete Study Session</h3>
            <p className="text-sm text-slate-600 mt-1">
              <span className="font-bold text-slate-900">{feedbackModal.task_title}</span> ({feedbackModal.duration}h)
            </p>
            <p className="text-xs text-slate-600 mt-5 mb-2.5 font-bold">
              Confidence rating for &ldquo;{feedbackModal.topic_name}&rdquo;
            </p>
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setConfidence(val)}
                  className={`py-2.5 rounded-2xl text-sm font-extrabold border transition-all ${
                    confidence === val
                      ? 'glass-btn-primary'
                      : 'glass-subcard text-slate-700 hover:bg-white/80'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
            <div className="flex justify-between text-[11px] font-medium text-slate-500 mt-2 px-1">
              <span>1 = Needs Revision</span>
              <span>5 = Mastered</span>
            </div>
            {confidence <= 2 && (
              <div className="mt-3 p-3 rounded-2xl bg-amber-50/80 border border-amber-200/80 text-xs font-medium text-amber-900">
                Low confidence automatically boosts this topic&apos;s revision priority in future schedules.
              </div>
            )}
            <div className="flex gap-2.5 mt-6">
              <button
                type="button"
                onClick={() => setFeedbackModal(null)}
                className="flex-1 py-2.5 rounded-2xl glass-btn-secondary text-sm font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={submitCompletion}
                className="flex-1 py-2.5 rounded-2xl glass-btn-teal text-sm font-bold disabled:opacity-60"
              >
                Save &amp; Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
