import { Activity, AlertTriangle, CheckCircle2, Gauge, GitMerge, Sparkles, Target, TrendingUp } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api'

export default function IntelligenceHubPage({ subjects, onRefresh, onToast }) {
  const [overview, setOverview] = useState(null)
  const [goal, setGoal] = useState('')
  const [goalDays, setGoalDays] = useState(14)
  const [topicId, setTopicId] = useState('')
  const [decomposed, setDecomposed] = useState(null)
  const [busy, setBusy] = useState(false)

  const [simHours, setSimHours] = useState(2)
  const [simDays, setSimDays] = useState(7)
  const [simResult, setSimResult] = useState(null)

  const allTopics = useMemo(
    () => subjects.flatMap((s) => s.topics.map((t) => ({ ...t, subject_name: s.subject_name, color: s.color }))),
    [subjects],
  )

  useEffect(() => {
    api.getIntelligenceOverview().then(setOverview).catch(() => {})
  }, [])

  useEffect(() => {
    if (!topicId && allTopics[0]?.id) setTopicId(String(allTopics[0].id))
  }, [allTopics, topicId])

  useEffect(() => {
    api.simulateLoad(simHours, simDays).then(setSimResult).catch(() => {})
  }, [simHours, simDays])

  const handleDecompose = async (createTasks = false) => {
    if (!goal.trim()) {
      onToast('Enter your academic goal first.', 'error')
      return
    }
    setBusy(true)
    try {
      const res = await api.decomposeGoal({
        goal: goal.trim(),
        days: Number(goalDays),
        create_tasks: createTasks,
        topic_id: topicId ? Number(topicId) : null,
      })
      setDecomposed(res)
      if (createTasks) {
        onToast(`Created ${res.created_task_ids.length} milestone task(s)!`)
        if (onRefresh) await onRefresh()
      }
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  // Group prerequisite graph nodes visually by subject
  const subjectChains = useMemo(() => {
    const groups = {}
    for (const node of overview?.graph_nodes || []) {
      groups[node.subject] = groups[node.subject] || { color: node.color, nodes: [] }
      groups[node.subject].nodes.push(node)
    }
    return Object.entries(groups)
  }, [overview])

  const totalStepHours = useMemo(
    () => (decomposed?.steps || []).reduce((acc, s) => acc + Number(s.estimated_hours || 0), 0),
    [decomposed],
  )

  return (
    <div className="space-y-6">
      <div className="glass-card p-6">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#6D5CE7] bg-[#6D5CE7]/10 px-2.5 py-1 rounded-full mb-2">
          <Activity className="w-3 h-3" /> AI-Powered Strategy &amp; Analytics
        </div>
        <h1 className="text-2xl font-extrabold text-[#172033] tracking-tight">Intelligence Hub</h1>
        <p className="text-sm text-slate-600 mt-1">
          Build tailored AI study roadmaps from any goal, simulate study load before overloading your week, monitor academic risks, and visualize topic prerequisites.
        </p>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card glass-card-hover p-5">
          <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-[#5145D8]" /> Learning Velocity
          </div>
          <div className="text-2xl font-extrabold text-[#172033] mt-1 tabular-nums">
            {overview?.velocity_hours_per_task ?? 0}h / task
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {overview?.completed_tasks_count ?? 0} task(s) completed
          </div>
        </div>
        <div className="glass-card glass-card-hover p-5">
          <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <Gauge className="w-3.5 h-3.5 text-[#16A085]" /> Revision Memory
          </div>
          <div className="text-2xl font-extrabold text-[#16A085] mt-1 tabular-nums">
            {overview?.revision_memory?.retention_readiness_pct ?? 0}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {overview?.revision_memory?.reviewed_cards ?? 0}/{overview?.revision_memory?.total_cards ?? 0} cards reviewed
          </div>
        </div>
        <div className="glass-card glass-card-hover p-5">
          <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-[#DC5268]" /> Risk Alerts
          </div>
          <div className="text-2xl font-extrabold text-[#DC5268] mt-1 tabular-nums">
            {overview?.risk_alerts?.length ?? 0}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Due within 3d or missed</div>
        </div>
        <div className="glass-card glass-card-hover p-5">
          <div className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
            <GitMerge className="w-3.5 h-3.5 text-[#2695F5]" /> Topic Connections
          </div>
          <div className="text-2xl font-extrabold text-[#2695F5] mt-1 tabular-nums">
            {overview?.prerequisites?.length ?? 0}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Across {subjectChains.length} subject(s)</div>
        </div>
      </div>

      {/* Goal Decomposer + Load Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-[#172033] flex items-center gap-2">
              <Target className="w-4 h-4 text-[#5145D8]" /> AI Academic Goal Decomposer
            </h2>
            {decomposed?.engine && (
              <span className="text-[10px] font-bold text-[#5145D8] bg-[#5145D8]/10 px-2 py-0.5 rounded-full">
                {decomposed.engine}
              </span>
            )}
          </div>
          <input
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            className="w-full px-3.5 py-2.5 glass-input text-sm"
            placeholder="e.g., Master Data Structures & Stacks for midterms..."
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-slate-600">Target Days</label>
              <input
                type="number"
                min={3}
                max={120}
                value={goalDays}
                onChange={(e) => setGoalDays(e.target.value)}
                className="w-full mt-1 px-3 py-2 glass-input text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600">Link Topic (for Tasks)</label>
              <select
                value={topicId}
                onChange={(e) => setTopicId(e.target.value)}
                className="w-full mt-1 px-2.5 py-2 glass-input text-xs font-medium"
              >
                {allTopics.length === 0 ? (
                  <option value="">Add a topic first</option>
                ) : (
                  allTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.subject_name} — {t.topic_name}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>
          <div className="flex gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleDecompose(false)}
              className="flex-1 py-2.5 glass-btn-secondary text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {busy ? 'Generating...' : 'Generate AI Roadmap'}
            </button>
            <button
              type="button"
              disabled={busy || !topicId}
              onClick={() => handleDecompose(true)}
              className="flex-1 py-2.5 glass-btn-primary text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Add All as Tasks
            </button>
          </div>
          {decomposed && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                <span>{decomposed.steps.length} tailored milestones</span>
                <span className="tabular-nums text-[#5145D8]">Total: {totalStepHours.toFixed(1)}h</span>
              </div>
              {decomposed.steps.map((s) => (
                <div key={s.step} className="glass-subcard rounded-xl p-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="font-bold text-[#172033]">{s.step}. {s.title}</span>
                    <span className="block text-[10px] font-semibold text-[#2695F5] mt-0.5">{s.task_type}</span>
                  </div>
                  <span className="text-slate-500 tabular-nums shrink-0 text-right">
                    <span className="font-bold text-[#172033]">{s.estimated_hours}h</span>
                    <span className="block text-[10px]">{s.deadline}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Study Load Simulator */}
        <div className="glass-card p-6 space-y-5">
          <h2 className="text-base font-extrabold text-[#172033] flex items-center gap-2">
            <Gauge className="w-4 h-4 text-[#16A085]" /> Study Load Simulator
          </h2>
          <p className="text-xs text-slate-500 -mt-3">
            Preview whether your pending tasks fit safely inside your available study budget.
          </p>
          <div>
            <label className="text-xs font-bold text-slate-700">
              Daily Study Hours: <span className="text-[#5145D8] tabular-nums">{simHours}h / day</span>
            </label>
            <input
              type="range"
              min={0.5}
              max={8}
              step={0.5}
              value={simHours}
              onChange={(e) => setSimHours(Number(e.target.value))}
              className="w-full accent-[#5145D8] mt-1.5"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-700">
              Planning Horizon: <span className="text-[#5145D8] tabular-nums">{simDays} days</span>
            </label>
            <input
              type="range"
              min={3}
              max={21}
              step={1}
              value={simDays}
              onChange={(e) => setSimDays(Number(e.target.value))}
              className="w-full accent-[#2695F5] mt-1.5"
            />
          </div>
          {simResult && (
            <div
              className={`p-5 rounded-2xl border space-y-3 ${
                simResult.overloaded
                  ? 'bg-[#DC5268]/10 border-[#DC5268]/35'
                  : 'bg-[#16A085]/10 border-[#16A085]/35'
              }`}
            >
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Pending</div>
                  <div className="text-xl font-extrabold tabular-nums text-[#172033]">{simResult.pending_hours}h</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Capacity</div>
                  <div className="text-xl font-extrabold tabular-nums text-[#172033]">{simResult.capacity_hours}h</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Flexibility</div>
                  <div className="text-xl font-extrabold tabular-nums text-[#16A085]">{simResult.flexibility_score}%</div>
                </div>
              </div>
              <div className="w-full h-2.5 bg-white/70 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, simResult.capacity_hours ? Math.round((simResult.pending_hours / simResult.capacity_hours) * 100) : 0)}%`,
                    backgroundColor: simResult.overloaded ? '#DC5268' : '#16A085',
                  }}
                />
              </div>
              <p className="text-xs font-bold text-[#172033] text-center">{simResult.recommendation}</p>
            </div>
          )}
        </div>
      </div>

      {/* Visual Topic Dependency Graph + Risk Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6 space-y-4">
          <h2 className="text-base font-extrabold text-[#172033]">Visual Topic Prerequisite Graph</h2>
          {subjectChains.length === 0 ? (
            <p className="text-xs text-slate-500">Add topics inside your subjects to visualize dependency chains.</p>
          ) : (
            <div className="space-y-4">
              {subjectChains.map(([subjName, group]) => (
                <div key={subjName} className="glass-subcard rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#172033]">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: group.color }} />
                    {subjName}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {group.nodes.map((node, i) => (
                      <div key={node.id} className="flex items-center gap-2">
                        <div className="px-3 py-1.5 rounded-xl bg-white/80 border border-[#5145D8]/25 text-xs font-bold text-[#172033]">
                          {node.label}
                          <span className="block text-[9px] font-semibold text-slate-400">{node.difficulty}</span>
                        </div>
                        {i < group.nodes.length - 1 && (
                          <span className="text-[#5145D8] font-extrabold">→</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card p-6 space-y-3">
          <h2 className="text-base font-extrabold text-[#172033]">Academic Risk Alerts</h2>
          {overview?.risk_alerts?.length ? (
            <div className="space-y-2.5">
              {overview.risk_alerts.map((r) => (
                <div key={r.task_id} className="glass-subcard rounded-xl p-3.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-[#172033]">{r.title}</div>
                    <div className="text-slate-500 mt-0.5">{r.subject} • {r.reason}</div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                      r.severity === 'high' ? 'bg-[#DC5268]/15 text-[#DC5268]' : 'bg-[#D99027]/15 text-[#D99027]'
                    }`}
                  >
                    {r.severity}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="glass-subcard rounded-xl p-6 text-center text-xs font-semibold text-[#16A085]">
              No high-risk deadlines detected! Keep up your momentum.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
