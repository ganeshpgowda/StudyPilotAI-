import { ExternalLink, Save, Trash2, User } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'

export default function SettingsPage({ user, onRefresh, onToast }) {
  const [name, setName] = useState(user?.name || '')
  const [dailyHours, setDailyHours] = useState(user?.daily_study_hours ?? 2)
  const [startHour, setStartHour] = useState(user?.preferred_start_hour ?? 18)
  const [saving, setSaving] = useState(false)
  const [fontScale, setFontScale] = useState(() => localStorage.getItem('sp_font_scale') || '100%')
  const [prefStyle, setPrefStyle] = useState(() => localStorage.getItem('sp_learning_style') || 'Visual')

  useEffect(() => {
    document.documentElement.style.fontSize = fontScale
    localStorage.setItem('sp_font_scale', fontScale)
  }, [fontScale])

  useEffect(() => {
    localStorage.setItem('sp_learning_style', prefStyle)
  }, [prefStyle])

  useEffect(() => {
    setName(user?.name || '')
    setDailyHours(user?.daily_study_hours ?? 2)
    setStartHour(user?.preferred_start_hour ?? 18)
  }, [user])

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await api.updateSettings({
        name: name.trim(),
        daily_study_hours: Number(dailyHours),
        preferred_start_hour: Number(startHour),
      })
      onToast('Profile & study preferences saved!')
      await onRefresh()
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleClearChat = async () => {
    await api.clearAssistantHistory()
    onToast('AI Chatbot conversation history cleared.')
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="glass-card p-6">
        <h1 className="text-2xl font-extrabold text-[#172033] tracking-tight">Settings and Profile</h1>
        <p className="text-sm text-slate-600 mt-1">
          Configure your student profile, daily study budget, and default planner start time.
        </p>
      </div>

      <form onSubmit={handleSave} className="glass-card p-6 space-y-5">
        <div className="flex items-center gap-4 pb-4 border-b border-white/60">
          <div className="w-14 h-14 rounded-2xl glass-btn-primary flex items-center justify-center text-lg font-extrabold">
            {(user?.name || 'S').slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="text-base font-extrabold text-[#172033]">{user?.name}</div>
            <div className="text-xs text-slate-500">{user?.email}</div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Full Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 glass-input text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Default Daily Study Limit: <span className="text-[#5145D8] tabular-nums">{dailyHours}h / day</span>
          </label>
          <input
            type="range"
            min={0.5}
            max={10}
            step={0.5}
            value={dailyHours}
            onChange={(e) => setDailyHours(Number(e.target.value))}
            className="w-full accent-[#5145D8]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Preferred Study Start Time</label>
          <select
            value={startHour}
            onChange={(e) => setStartHour(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 glass-input text-sm font-medium"
          >
            {[6, 7, 8, 9, 14, 16, 17, 18, 19, 20].map((h) => (
              <option key={h} value={h}>
                {h > 12 ? `${h - 12}:00 PM` : h === 12 ? '12:00 PM' : `${h}:00 AM`}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 glass-btn-primary text-sm font-bold disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Preferences'}
        </button>
      </form>

      <div className="glass-card p-6 space-y-4">
        <h2 className="text-base font-extrabold text-[#172033]">Accessibility Controls &amp; Learning Preferences</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Text Size</label>
            <div className="flex gap-2">
              {[
                { label: 'S', value: '92%' },
                { label: 'Normal', value: '100%' },
                { label: 'Large', value: '110%' },
                { label: 'XL', value: '120%' },
              ].map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setFontScale(s.value)}
                  className={`flex-1 py-2 text-xs font-bold ${fontScale === s.value ? 'glass-btn-primary' : 'glass-btn-secondary'}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Preferred Explanation Style</label>
            <select
              value={prefStyle}
              onChange={(e) => setPrefStyle(e.target.value)}
              className="w-full px-3.5 py-2 glass-input text-xs font-semibold"
            >
              <option>Visual</option>
              <option>Step-by-Step</option>
              <option>Examples First</option>
              <option>Audio-Friendly</option>
            </select>
          </div>
        </div>
        <p className="text-[11px] text-slate-500">
          Keyboard navigation is enabled across all buttons and inputs (Tab / Shift+Tab / Enter). Text-to-speech is available inside AI Chatbot and Learning Studio.
        </p>
      </div>

      <div className="glass-card p-6 space-y-4">
        <h2 className="text-base font-extrabold text-[#172033] flex items-center gap-2">
          <User className="w-4 h-4 text-[#5145D8]" /> Workspace Actions
        </h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleClearChat}
            className="inline-flex items-center gap-2 px-4 py-2 glass-btn-secondary text-xs font-bold text-[#DC5268]"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear AI Chat History
          </button>
          <a
            href="/docs"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 glass-btn-secondary text-xs font-bold text-[#5145D8]"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Open FastAPI Swagger Docs
          </a>
        </div>
      </div>
    </div>
  )
}
