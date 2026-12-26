import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
  RefreshCw,
  Sparkles,
  Target,
} from 'lucide-react'
import { daysUntil, formatDate, formatTime, priorityBadge, toLocalDateKey } from '../lib/format'

export default function DashboardPage({ user, tasks, sessions, analytics, onNavigate, onCompleteSession }) {
  const summary = analytics?.summary || {}
  const suggestions = analytics?.revision_suggestions || []
  const todayKey = toLocalDateKey(new Date().toISOString())

  const todaySessions = sessions.filter((s) => toLocalDateKey(s.start_time) === todayKey)
  const upcomingTasks = tasks.filter((t) => t.status !== 'completed').slice(0, 5)

  const kpis = [
    {
      label: 'Completed Hours',
      value: `${summary.total_completed_hours ?? 0}h`,
      sub: `${summary.completed_sessions ?? 0} sessions logged`,
      icon: Clock,
      tone: 'bg-indigo-500/12 text-indigo-600 border-indigo-200/60',
    },
    {
      label: 'Completion Rate',
      value: `${summary.completion_rate ?? 0}%`,
      sub: `${summary.completed_tasks ?? 0} of ${(summary.completed_tasks ?? 0) + (summary.pending_tasks ?? 0)} tasks done`,
      icon: Target,
      tone: 'bg-teal-500/12 text-teal-600 border-teal-200/60',
    },
    {
      label: 'Scheduled (7 Days)',
      value: `${summary.upcoming_scheduled_hours ?? 0}h`,
      sub: `Capped at ${user?.daily_study_hours ?? 2}h / day`,
      icon: CalendarClock,
      tone: 'bg-sky-500/12 text-sky-600 border-sky-200/60',
    },
    {
      label: 'Study Streak',
      value: `${summary.streak_days ?? 0}d`,
      sub: summary.streak_days > 0 ? 'Consistent momentum' : 'Start your streak today',
      icon: Flame,
      tone: 'bg-rose-500/12 text-rose-600 border-rose-200/60',
    },
  ]

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="glass-panel rounded-3xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-700 glass-subcard px-3 py-1 rounded-full mb-2">
            <Sparkles className="w-3 h-3" />
            Daily Command Center
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Welcome back, {user?.name?.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Your adaptive plan is balanced within a <span className="font-bold text-slate-900 tabular-nums">{user?.daily_study_hours ?? 2}h/day</span> study budget.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('planner')}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl glass-btn-primary text-sm font-bold shrink-0"
        >
          <RefreshCw className="w-4 h-4" />
          Open Adaptive Planner
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <div key={kpi.label} className="glass-card glass-card-hover rounded-3xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{kpi.label}</p>
                  <p className="text-3xl font-extrabold text-slate-900 mt-1.5 tabular-nums tracking-tight">
                    {kpi.value}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 font-medium">{kpi.sub}</p>
                </div>
                <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${kpi.tone}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Sessions */}
        <div className="lg:col-span-2 glass-card rounded-3xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">Today&apos;s Study Sessions</h2>
              <p className="text-xs text-slate-500 mt-0.5">Check off completed blocks or jump to rebalance.</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="text-xs font-bold text-indigo-700 hover:text-indigo-800 glass-subcard px-3 py-1.5 rounded-full inline-flex items-center gap-1"
            >
              Full Schedule <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {todaySessions.length === 0 ? (
            <div className="rounded-2xl glass-subcard p-8 text-center">
              <CalendarClock className="w-9 h-9 text-indigo-400 mx-auto mb-2.5" />
              <p className="text-sm font-bold text-slate-800">No sessions scheduled for today</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                Open the Adaptive Planner to generate a realistic timetable using your current deadlines.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="mt-4 px-4 py-2 rounded-xl glass-btn-primary text-xs font-bold"
              >
                Generate Timetable
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {todaySessions.map((session) => (
                <div
                  key={session.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border transition-all ${
                    session.completed
                      ? 'bg-emerald-500/8 border-emerald-200/70'
                      : 'glass-subcard hover:bg-white/70'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className="w-1.5 h-12 rounded-full shrink-0 mt-0.5"
                      style={{ backgroundColor: session.subject_color }}
                    />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-600">{session.subject_name}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums ${priorityBadge(session.priority)}`}>
                          P {session.priority.toFixed(0)}
                        </span>
                      </div>
                      <p className={`text-sm font-bold mt-0.5 ${session.completed ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                        {session.task_title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {formatTime(session.start_time)} • {session.duration}h • {session.topic_name}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onCompleteSession(session.id, !session.completed)}
                    className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 transition-all ${
                      session.completed
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm'
                        : 'glass-btn-secondary hover:border-emerald-300 hover:text-emerald-700'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {session.completed ? 'Completed' : 'Mark Done'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Revision Priority Card */}
        <div className="glass-card rounded-3xl p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">Revision Alerts</h2>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-500/12 text-amber-800 border border-amber-300/60">
              AI Signals
            </span>
          </div>

          {suggestions.length === 0 ? (
            <div className="glass-subcard rounded-2xl p-6 text-center">
              <p className="text-sm font-semibold text-slate-700">All topics look balanced!</p>
              <p className="text-xs text-slate-500 mt-1">Keep logging confidence feedback after sessions.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {suggestions.slice(0, 4).map((item) => (
                <div
                  key={item.topic_id}
                  className="p-3.5 rounded-2xl bg-amber-50/65 backdrop-blur-md border border-amber-200/70"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700">{item.subject_name}</span>
                    <span className="text-[11px] font-bold text-amber-800 tabular-nums">
                      +{item.recommended_minutes}m
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">{item.topic_name}</p>
                  <p className="text-xs text-slate-600 mt-1 flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>{item.reasons.join(', ')}.</span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Highest-Priority Deadlines Table */}
      <div className="glass-card rounded-3xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">Highest-Priority Deadlines</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ranked dynamically with <span className="font-mono font-semibold text-slate-700">P = 0.40U + 0.25D + 0.20I + 0.15R</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="text-xs font-bold text-indigo-700 hover:text-indigo-800 glass-subcard px-3 py-1.5 rounded-full inline-flex items-center gap-1 self-start sm:self-auto"
          >
            All Tasks <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/70 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-4 font-bold">Task</th>
                <th className="py-2.5 px-3 font-bold">Subject</th>
                <th className="py-2.5 px-3 font-bold">Deadline</th>
                <th className="py-2.5 px-3 font-bold">Difficulty</th>
                <th className="py-2.5 px-3 font-bold">Remaining</th>
                <th className="py-2.5 pl-3 font-bold text-right">Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/60 text-sm">
              {upcomingTasks.map((task) => {
                const left = daysUntil(task.deadline)
                return (
                  <tr key={task.id} className="hover:bg-white/45 transition-colors">
                    <td className="py-3.5 pr-4">
                      <p className="font-bold text-slate-900">{task.title}</p>
                      <p className="text-xs text-slate-500">{task.topic_name}</p>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: task.subject_color }} />
                        {task.subject_name}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-xs tabular-nums">
                      <span className={left <= 2 ? 'font-bold text-rose-600' : 'font-semibold text-slate-700'}>
                        {formatDate(task.deadline)}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        {left < 0 ? `${Math.abs(left)}d overdue` : left === 0 ? 'Due today' : `In ${left}d`}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-xs font-medium text-slate-600">{task.difficulty}</td>
                    <td className="py-3.5 px-3 text-xs font-semibold text-slate-700 tabular-nums">
                      {task.remaining_hours}h left
                    </td>
                    <td className="py-3.5 pl-3 text-right">
                      <span className={`inline-block text-xs font-extrabold tabular-nums px-3 py-1 rounded-full shadow-xs ${priorityBadge(task.priority)}`}>
                        {task.priority.toFixed(1)}
                      </span>
                    </td>
                  </tr>
                )
              })}
              {upcomingTasks.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    All caught up! Add a new task to keep your momentum going.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
