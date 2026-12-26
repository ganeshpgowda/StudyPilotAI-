import { ArrowRight, Compass, Sparkles } from 'lucide-react'
import { useState } from 'react'
import IsometricCubeBg from '../components/IsometricCubeBg'
import { api, setToken } from '../lib/api'

export default function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [dailyHours, setDailyHours] = useState(2)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res =
        mode === 'login'
          ? await api.login({ email, password })
          : await api.register({
              name,
              email,
              password,
              daily_study_hours: Number(dailyHours),
            })
      setToken(res.access_token)
      onAuthenticated(res.user)
    } catch (err) {
      setError(err.message || 'Authentication failed')
    } finally {
      setLoading(false)
    }
  }

  const handleDemoLogin = async () => {
    setError('')
    setLoading(true)
    try {
      const res = await api.login({
        email: 'demo@studypilot.ai',
        password: 'StudyPilot123!',
      })
      setToken(res.access_token)
      onAuthenticated(res.user)
    } catch (err) {
      setError(err.message || 'Could not sign into demo account')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 sm:p-8 overflow-hidden">
      {/* Interactive 3D Isometric Cube Grid Background */}
      <IsometricCubeBg />

      {/* Ambient Liquid Glass Orbs */}
      <div className="glass-bg-orbs" aria-hidden="true">
        <div className="glass-orb glass-orb-1" />
        <div className="glass-orb glass-orb-2" />
        <div className="glass-orb glass-orb-3" />
        {/* Giant Rotating StudyPilot AI Background Watermark */}
        <div className="absolute inset-0 flex items-center justify-center">
          <Compass
            strokeWidth={0.75}
            className="w-[540px] h-[540px] sm:w-[680px] sm:h-[680px] text-[#5145D8]/12 dark:text-indigo-400/12 animate-[spin_28s_linear_infinite]"
          />
        </div>
      </div>

      <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Liquid Glass Showcase */}
        <div className="lg:col-span-7 glass-panel rounded-[2rem] p-8 sm:p-11 flex flex-col justify-between overflow-hidden relative">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl glass-btn-primary flex items-center justify-center">
              <Compass className="w-6 h-6 text-white animate-[spin_8s_linear_infinite]" />
            </div>
            <div>
              <div className="text-lg font-extrabold text-slate-900 tracking-tight">
                StudyPilot <span className="text-indigo-600">AI</span>
              </div>
              <div className="text-xs font-medium text-slate-500">
                Intelligent Academic Planning Companion
              </div>
            </div>
          </div>

          <div className="my-auto py-10">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 glass-subcard px-3.5 py-1.5 rounded-full mb-5">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              Plan smarter. Study consistently.
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 leading-[1.12]">
              An academic planner that{' '}
              <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-600 bg-clip-text text-transparent">
                adapts in real time
              </span>
              .
            </h1>
            <p className="mt-4 text-slate-600 text-[15px] leading-relaxed max-w-xl">
              Convert subjects, exam deadlines, topic difficulty, and daily study hours into a realistic schedule.
              Miss a session? StudyPilot AI rebalances your remaining plan without overloading your week.
            </p>
          </div>
        </div>

        {/* Right Liquid Glass Auth Form */}
        <div className="lg:col-span-5 glass-panel rounded-[2rem] p-7 sm:p-8 flex flex-col justify-center">
          <div className="flex gap-1 p-1 rounded-2xl glass-subcard mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login')
                setError('')
              }}
              className={`flex-1 py-2 text-sm font-bold rounded-xl transition-all ${
                mode === 'login' ? 'glass-nav-active' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register')
                setError('')
              }}
              className={`flex-1 py-2 text-sm font-bold rounded-xl transition-all ${
                mode === 'register' ? 'glass-nav-active' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
            {mode === 'login' ? 'Welcome back' : 'Create your workspace'}
          </h2>
          <p className="text-sm text-slate-500 mt-1 mb-5">
            {mode === 'login'
              ? 'Sign in to access your adaptive timetable and deadlines.'
              : 'Configure your profile and daily study hour limit.'}
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-2xl bg-rose-500/10 border border-rose-300/60 text-rose-700 text-sm font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Nair"
                  className="w-full px-3.5 py-2.5 rounded-xl glass-input text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.edu"
                className="w-full px-3.5 py-2.5 rounded-xl glass-input text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl glass-input text-sm"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Daily Available Study Hours:{' '}
                  <span className="text-indigo-600 tabular-nums">{dailyHours}h/day</span>
                </label>
                <input
                  type="range"
                  min={1}
                  max={8}
                  step={0.5}
                  value={dailyHours}
                  onChange={(e) => setDailyHours(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-2xl glass-btn-primary font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-white/60">
            <button
              type="button"
              disabled={loading}
              onClick={handleDemoLogin}
              className="w-full py-2.5 px-4 rounded-2xl glass-btn-teal font-bold text-sm disabled:opacity-60"
            >
              Try Demo Student (Java, Math &amp; Networks)
            </button>
            <p className="text-[11px] text-center text-slate-500 mt-2.5">
              Demo credentials: <span className="font-mono">demo@studypilot.ai</span> /{' '}
              <span className="font-mono">StudyPilot123!</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
