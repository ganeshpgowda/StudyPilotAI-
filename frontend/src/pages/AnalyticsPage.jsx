import { AlertTriangle, Award, BookOpen, CheckCircle2, Flame, Target } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export default function AnalyticsPage({ analytics }) {
  const summary = analytics?.summary || {}
  const daily = analytics?.daily_breakdown || []
  const bySubject = analytics?.subject_breakdown || []
  const suggestions = analytics?.revision_suggestions || []

  const statCards = [
    { label: 'Total Studied', value: `${summary.total_completed_hours ?? 0}h`, icon: Award, tone: 'bg-indigo-500/12 text-indigo-600' },
    { label: 'Session Completion', value: `${summary.completion_rate ?? 0}%`, icon: Target, tone: 'bg-teal-500/12 text-teal-600' },
    {
      label: 'Tasks Completed',
      value: `${summary.completed_tasks ?? 0} / ${(summary.completed_tasks ?? 0) + (summary.pending_tasks ?? 0)}`,
      icon: CheckCircle2,
      tone: 'bg-emerald-500/12 text-emerald-600',
    },
    { label: 'Active Streak', value: `${summary.streak_days ?? 0} days`, icon: Flame, tone: 'bg-rose-500/12 text-rose-600' },
  ]

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-3xl p-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Weekly Progress Report
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Visual breakdown of completed vs planned hours, subject workload balance, and personalized revision priorities.
        </p>
      </div>

      {/* Stat Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((s) => {
          const Icon = s.icon
          return (
            <div key={s.label} className="glass-card glass-card-hover rounded-3xl p-5 flex items-center gap-4">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${s.tone}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">{s.label}</p>
                <p className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">{s.value}</p>
              </div>
            </div>
          )
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-3xl p-6 min-w-0">
          <h2 className="text-base font-extrabold text-slate-900">Daily Study Hours (Last 7 Days)</h2>
          <p className="text-xs text-slate-500 mb-5">Completed vs planned hours per day</p>
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={daily} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.35)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '16px',
                    backgroundColor: 'rgba(255,255,255,0.88)',
                    backdropFilter: 'blur(14px)',
                    border: '1px solid rgba(255,255,255,0.9)',
                    boxShadow: '0 8px 24px rgba(15,23,42,0.1)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="completed_hours" name="Completed (h)" fill="#4f46e5" radius={[8, 8, 0, 0]} />
                <Bar dataKey="planned_hours" name="Planned (h)" fill="#94a3b8" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-3xl p-6 min-w-0">
          <h2 className="text-base font-extrabold text-slate-900">Hours by Subject</h2>
          <p className="text-xs text-slate-500 mb-5">Completed vs upcoming scheduled workload</p>
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={bySubject} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.35)" vertical={false} />
                <XAxis dataKey="subject_name" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '16px',
                    backgroundColor: 'rgba(255,255,255,0.88)',
                    backdropFilter: 'blur(14px)',
                    border: '1px solid rgba(255,255,255,0.9)',
                    boxShadow: '0 8px 24px rgba(15,23,42,0.1)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="completed_hours" name="Completed (h)" radius={[8, 8, 0, 0]}>
                  {bySubject.map((entry) => (
                    <Cell key={entry.subject_id} fill={entry.color} />
                  ))}
                </Bar>
                <Bar dataKey="scheduled_hours" name="Scheduled (h)" fill="#94a3b8" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Subject Completion Breakdown */}
      <div className="glass-card rounded-3xl p-6">
        <h2 className="text-base font-extrabold text-slate-900 mb-4 flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-indigo-600" /> Subject Progress Summary
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {bySubject.map((subj) => {
            const pct = subj.tasks_total ? Math.round((subj.tasks_completed / subj.tasks_total) * 100) : 0
            return (
              <div key={subj.subject_id} className="p-4 rounded-2xl glass-subcard">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: subj.color }} />
                    {subj.subject_name}
                  </span>
                  <span className="text-xs font-extrabold text-slate-700 tabular-nums">{pct}%</span>
                </div>
                <div className="w-full h-2 bg-white/80 rounded-full overflow-hidden border border-white">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: subj.color }}
                  />
                </div>
                <p className="text-xs text-slate-600 mt-2.5 tabular-nums">
                  {subj.tasks_completed}/{subj.tasks_total} tasks • {subj.completed_hours}h studied • {subj.scheduled_hours}h planned
                </p>
              </div>
            )
          })}
        </div>
      </div>

      {/* Revision Insights */}
      {suggestions.length > 0 && (
        <div className="glass-card rounded-3xl p-6">
          <h2 className="text-base font-extrabold text-slate-900 mb-4 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" /> Personalized Revision Recommendations
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {suggestions.map((s) => (
              <div key={s.topic_id} className="p-4 rounded-2xl bg-amber-50/70 backdrop-blur-md border border-amber-200/75">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">{s.subject_name}</span>
                  <span className="text-xs font-extrabold text-amber-800 tabular-nums">
                    +{s.recommended_minutes} min recall
                  </span>
                </div>
                <p className="text-sm font-extrabold text-slate-900 mt-0.5">{s.topic_name}</p>
                <p className="text-xs text-slate-700 mt-1">{s.action}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
