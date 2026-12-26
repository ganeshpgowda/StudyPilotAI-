import { Award, BookOpen, CheckCircle2, Clock, FileSearch, Flame, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'

const ICON_MAP = {
  sparkles: Sparkles,
  book: BookOpen,
  clock: Clock,
  flame: Flame,
  check: CheckCircle2,
  award: Award,
  file: FileSearch,
}

export default function AchievementsPage() {
  const [data, setData] = useState({ unlocked_count: 0, total_count: 0, points: 0, achievements: [] })

  useEffect(() => {
    api.getAchievements().then(setData).catch(() => {})
  }, [])

  return (
    <div className="space-y-6">
      <div className="glass-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033] tracking-tight">Achievements</h1>
          <p className="text-sm text-slate-600 mt-1">
            Milestones calculated directly from your completed sessions, tasks, quizzes, and syllabus uploads.
          </p>
        </div>
        <div className="flex gap-3">
          <div className="glass-subcard rounded-xl px-4 py-2.5 text-center">
            <div className="text-[10px] font-bold uppercase text-slate-400">Unlocked</div>
            <div className="text-xl font-extrabold text-[#16A085] tabular-nums">
              {data.unlocked_count}/{data.total_count}
            </div>
          </div>
          <div className="glass-subcard rounded-xl px-4 py-2.5 text-center">
            <div className="text-[10px] font-bold uppercase text-slate-400">Study XP</div>
            <div className="text-xl font-extrabold text-[#5145D8] tabular-nums">{data.points}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {data.achievements.map((item) => {
          const Icon = ICON_MAP[item.icon] || Award
          return (
            <div
              key={item.code}
              className={`glass-card p-5 transition-all ${item.unlocked ? 'border-[#16A085]/40' : 'opacity-85'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                    item.unlocked
                      ? 'bg-[#16A085]/15 text-[#16A085]'
                      : 'bg-slate-200/70 text-slate-500'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span
                  className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                    item.unlocked ? 'bg-[#16A085]/12 text-[#16A085]' : 'bg-slate-200/70 text-slate-600'
                  }`}
                >
                  {item.unlocked ? 'Unlocked' : `${item.progress}%`}
                </span>
              </div>
              <h3 className="text-base font-extrabold text-[#172033] mt-3">{item.title}</h3>
              <p className="text-xs text-slate-500 mt-1">{item.description}</p>
              <div className="w-full h-1.5 bg-white/80 rounded-full overflow-hidden mt-4">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${item.progress}%`,
                    background: item.unlocked
                      ? '#16A085'
                      : 'linear-gradient(90deg, #5145D8 0%, #6D5CE7 100%)',
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
