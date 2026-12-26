import { AlertTriangle, Brain, CheckCircle2, ShieldAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'

export default function KnowledgePage({ onNavigate }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api
      .getKnowledgeGaps()
      .then(setData)
      .finally(() => setLoading(false))
  }, [])

  const summary = data?.summary || {}
  const topics = data?.topics || []

  return (
    <div className="space-y-6">
      <div className="glass-card p-6">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#DC5268] bg-[#DC5268]/10 px-2.5 py-1 rounded-full mb-2">
          <Brain className="w-3 h-3" />
          Evidence-Based Mastery Tracker
        </div>
        <h1 className="text-2xl font-extrabold text-[#172033] tracking-tight">Knowledge Gaps</h1>
        <p className="text-sm text-slate-600 mt-1">
          Identifies weak topics by combining missed sessions, revision flags, self-reported confidence, and actual quiz accuracy. Self-reported confidence is never treated as proof of mastery.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Topics', value: summary.total_topics ?? 0, color: 'text-[#5145D8]' },
          { label: 'Knowledge Gaps', value: summary.knowledge_gaps ?? 0, color: 'text-[#DC5268]' },
          { label: 'Quiz-Verified', value: summary.evidence_verified ?? 0, color: 'text-[#2695F5]' },
          { label: 'Strong Topics', value: summary.strong_topics ?? 0, color: 'text-[#16A085]' },
        ].map((card) => (
          <div key={card.label} className="glass-card p-5">
            <div className="text-xs font-semibold text-slate-500">{card.label}</div>
            <div className={`text-3xl font-extrabold tabular-nums mt-1 ${card.color}`}>{card.value}</div>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="glass-card p-10 text-center text-sm text-slate-500">Analyzing topic mastery...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {topics.map((t) => {
            const isGap = t.status === 'gap'
            const isStrong = t.status === 'strong'
            return (
              <div key={t.topic_id} className="glass-card glass-card-hover p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: t.subject_color }} />
                      {t.subject_name}
                    </span>
                    <h3 className="text-base font-extrabold text-[#172033] mt-0.5">{t.topic_name}</h3>
                  </div>
                  <span
                    className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded-full inline-flex items-center gap-1 shrink-0 ${
                      isGap
                        ? 'bg-[#DC5268]/12 text-[#DC5268]'
                        : isStrong
                          ? 'bg-[#16A085]/12 text-[#16A085]'
                          : 'bg-[#D99027]/12 text-[#D99027]'
                    }`}
                  >
                    {isGap ? <ShieldAlert className="w-3 h-3" /> : isStrong ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                    {isGap ? 'Gap' : isStrong ? 'Strong' : 'Developing'}
                  </span>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-slate-500">{t.evidence_source}</span>
                    <span className="tabular-nums text-[#172033]">{t.mastery_indicator}%</span>
                  </div>
                  <div className="w-full h-2 bg-white/80 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${t.mastery_indicator}%`,
                        backgroundColor: isGap ? '#DC5268' : isStrong ? '#16A085' : '#D99027',
                      }}
                    />
                  </div>
                </div>

                <div className="text-xs text-slate-600 glass-subcard rounded-xl p-3">
                  {t.evidence_summary}
                </div>

                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                  <span>Self-confidence: {t.self_confidence}/5 • Missed: {t.missed_sessions_count}</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('revision')}
                    className="text-[#5145D8] hover:underline font-bold"
                  >
                    Revise Cards →
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
