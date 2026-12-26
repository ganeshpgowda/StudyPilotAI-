import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  ClipboardList,
  Code2,
  GraduationCap,
  HelpCircle,
  KeyRound,
  Lightbulb,
  Send,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import RichAnswer from '../components/RichAnswer'
import { api } from '../lib/api'

const LEVELS = ['beginner', 'intermediate', 'advanced']
const MODES = [
  { id: 'step-by-step', label: 'Step-by-Step' },
  { id: 'story', label: 'Story / Analogy' },
  { id: 'visual', label: 'Visual Diagram' },
  { id: 'exam', label: 'Exam-Focused' },
  { id: 'code', label: 'Code-First' },
]

export default function ProfessorPage({ onToast }) {
  const [topic, setTopic] = useState('')
  const [level, setLevel] = useState('beginner')
  const [mode, setMode] = useState('step-by-step')
  const [speed, setSpeed] = useState('balanced')
  const [lesson, setLesson] = useState(null)
  const [loading, setLoading] = useState(false)

  // Adaptive checkpoint state
  const [selectedOpt, setSelectedOpt] = useState(null)
  const [checkpointResult, setCheckpointResult] = useState(null)
  const [scoreStats, setScoreStats] = useState({ correct: 0, total: 0 })

  // Doubt-clearing chatbot engine (,,, + Gemini Flash / Aragon API Keys)
  const [doubtInput, setDoubtInput] = useState('')
  const [doubts, setDoubts] = useState([])
  const [doubtBusy, setDoubtBusy] = useState(false)
  const [provider, setProvider] = useState(() => localStorage.getItem('prof_provider') || 'auto')
  const [showKeys, setShowKeys] = useState(false)
  const [flashKey, setFlashKey] = useState(() => localStorage.getItem('prof_gemini_flash_key') || '')
  const [flashModel, setFlashModel] = useState(() => localStorage.getItem('prof_gemini_flash_model') || 'gemini-3.5-flash-lite')
  const [aragonKey, setAragonKey] = useState(() => localStorage.getItem('prof_gemini_aragon_key') || '')
  const [aragonModel, setAragonModel] = useState(() => localStorage.getItem('prof_gemini_aragon_model') || 'gemini-3-flash-preview')
  const doubtEndRef = useRef(null)

  useEffect(() => {
    localStorage.setItem('prof_provider', provider)
  }, [provider])

  useEffect(() => {
    localStorage.setItem('prof_gemini_flash_key', flashKey)
    localStorage.setItem('prof_gemini_flash_model', flashModel)
    localStorage.setItem('prof_gemini_aragon_key', aragonKey)
    localStorage.setItem('prof_gemini_aragon_model', aragonModel)
  }, [flashKey, flashModel, aragonKey, aragonModel])

  useEffect(() => {
    doubtEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [doubts, doubtBusy])

  // Code Debugging Tutor & Playground
  const [showNotes, setShowNotes] = useState(false)
  const [debugLang, setDebugLang] = useState('java')
  const [debugCode, setDebugCode] = useState('')
  const [debugErr, setDebugErr] = useState('')
  const [debugResult, setDebugResult] = useState(null)

  const fetchLesson = async (t = topic, lv = level, md = mode, sp = speed) => {
    setLoading(true)
    setSelectedOpt(null)
    setCheckpointResult(null)
    setShowNotes(false)
    try {
      const res = await api.professorTeach({ topic: t, level: lv, mode: md, speed: sp })
      setLesson(res)
      setDebugCode(res.code || '')
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // Wait for the user to enter their own topic
  }, [])

  const submitCheckpoint = async (idx) => {
    if (!lesson?.checkpoint) return
    setSelectedOpt(idx)
    try {
      const res = await api.professorCheckpoint({
        topic: lesson.title,
        level: lesson.level,
        selected_index: idx,
        correct_index: lesson.checkpoint.correct_index,
        explanation: lesson.checkpoint.explanation,
      })
      setCheckpointResult(res)
      setScoreStats((prev) => ({
        correct: prev.correct + (res.is_correct ? 1 : 0),
        total: prev.total + 1,
      }))
      setSpeed(res.recommended_speed)
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  const askDoubt = async (e, presetText = null) => {
    if (e) e.preventDefault()
    const q = (presetText ?? doubtInput).trim()
    if (!q || doubtBusy) return
    setDoubtBusy(true)
    setDoubtInput('')
    try {
      const history = doubts.flatMap((d) => [
        { role: 'user', content: d.q },
        { role: 'assistant', content: d.answer },
      ])
      const activeKey = provider === 'gemini_flash' ? flashKey : provider === 'gemini_aragon' ? aragonKey : ''
      const activeModel = provider === 'gemini_flash' ? flashModel : provider === 'gemini_aragon' ? aragonModel : ''
      const res = await api.professorDoubt({
        topic: lesson?.title || topic,
        question: q,
        history,
        provider,
        api_key: activeKey || undefined,
        model_name: activeModel || undefined,
      })
      setDoubts((prev) => [...prev, { q, ...res }])
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setDoubtBusy(false)
    }
  }

  const runDebugger = async (e) => {
    e.preventDefault()
    try {
      setDebugResult(await api.professorDebug({ code: debugCode, language: debugLang, error_message: debugErr }))
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  const speakLesson = () => {
    if (!lesson || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const clean = `${lesson.title}, ${lesson.level} level. ${lesson.summary} Analogy: ${lesson.analogy}`.replace(/\*\*/g, '')
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(clean))
  }

  const masteryPct = scoreStats.total ? Math.round((scoreStats.correct / scoreStats.total) * 100) : 0

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="glass-card p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#5145D8] bg-[#5145D8]/10 px-2.5 py-1 rounded-full mb-2">
            <GraduationCap className="w-3.5 h-3.5" />
            Adaptive Teaching Intelligence • Zero to Advanced
          </div>
          <h1 className="text-2xl font-extrabold text-[#172033] tracking-tight">AI Professor</h1>
          <p className="text-sm text-slate-600 mt-1">
            Explains any topic from beginner to advanced, detects misconceptions, debugs code, and adapts teaching pace to your answers.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="glass-subcard rounded-xl px-4 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-slate-400">Pace</div>
            <div className="text-sm font-extrabold text-[#5145D8] capitalize">{speed}</div>
          </div>
          <div className="glass-subcard rounded-xl px-4 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-slate-400">Understanding</div>
            <div className="text-sm font-extrabold text-[#16A085] tabular-nums">
              {scoreStats.total ? `${masteryPct}% (${scoreStats.correct}/${scoreStats.total})` : 'Start Quiz'}
            </div>
          </div>
        </div>
      </div>

      {/* Topic Selector & Controls */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && topic.trim()) fetchLesson(topic, level, mode, speed)
            }}
            placeholder="Enter any topic you want AI Professor to teach..."
            className="flex-1 px-4 py-2.5 glass-input text-sm font-medium"
          />
          <button
            type="button"
            onClick={() => topic.trim() && fetchLesson(topic, level, mode, speed)}
            disabled={loading || !topic.trim()}
            className="px-5 py-2.5 glass-btn-primary text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            {loading ? 'Preparing Lesson...' : 'Teach Me'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/60">
          {/* Level progression pills */}
          <div className="flex items-center gap-1.5">
            {LEVELS.map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => {
                  setLevel(lv)
                  if (topic.trim()) fetchLesson(topic, lv, mode, speed)
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold capitalize border transition-all ${
                  level === lv ? 'glass-btn-primary' : 'glass-btn-secondary'
                }`}
              >
                {lv}
              </button>
            ))}
          </div>

          {/* Mode + Speed */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={mode}
              onChange={(e) => {
                setMode(e.target.value)
                fetchLesson(topic, level, e.target.value, speed)
              }}
              className="px-3 py-1.5 glass-input text-xs font-semibold"
            >
              {MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  Mode: {m.label}
                </option>
              ))}
            </select>
            <select
              value={speed}
              onChange={(e) => setSpeed(e.target.value)}
              className="px-3 py-1.5 glass-input text-xs font-semibold"
            >
              <option value="slow">Speed: Slow &amp; Gentle</option>
              <option value="balanced">Speed: Balanced</option>
              <option value="fast">Speed: Fast &amp; Deep</option>
            </select>
            <button type="button" onClick={speakLesson} className="p-2 glass-btn-secondary text-[#5145D8]" title="Read lesson aloud">
              <Volume2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowNotes((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 glass-btn-secondary text-xs font-bold"
            >
              <ClipboardList className="w-3.5 h-3.5" /> Lesson Notes
            </button>
          </div>
        </div>
      </div>

      {/* Main Layout: Lesson on Left (when generated) + Always-Visible Chatbot & Debugger on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          {!lesson ? (
            <div className="glass-card p-10 text-center space-y-2">
              <GraduationCap className="w-10 h-10 text-[#5145D8] mx-auto opacity-75" />
              <h2 className="text-base font-extrabold text-[#172033]">Enter any topic above to start a lesson</h2>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                AI Professor will generate a tailored Beginner → Intermediate → Advanced lesson with a real-life analogy, step-by-step breakdown, visual diagram, and checkpoint question.
              </p>
            </div>
          ) : (
            <>
            {/* Explanation Card */}
            <div className="glass-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold text-[#172033]">
                  {lesson.title}
                </h2>
                <span className="text-[11px] font-bold uppercase px-2.5 py-1 rounded-full bg-[#5145D8]/12 text-[#5145D8]">
                  {lesson.level}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-[#2695F5]">{lesson.mode_note}</p>
              <p className="text-sm text-[#172033] leading-relaxed">{lesson.summary.replace(/\*\*/g, '')}</p>

              {/* Real-life Analogy */}
              <div className="glass-subcard rounded-xl p-4 border-l-4 border-[#16A085]">
                <div className="text-[11px] font-bold uppercase text-[#16A085] flex items-center gap-1.5 mb-1">
                  <Lightbulb className="w-3.5 h-3.5" /> Real-Life Example
                </div>
                <p className="text-sm text-slate-700">{lesson.analogy.replace(/\*\*/g, '')}</p>
              </div>

              {/* Step-by-Step Micro-Lessons */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Step-by-Step Lesson</div>
                {lesson.steps.map((s, i) => (
                  <div key={i} className="glass-subcard rounded-xl px-4 py-2.5 text-sm text-[#172033] font-medium">
                    {s.replace(/^\d+\.\s*/, `${i + 1}. `)}
                  </div>
                ))}
              </div>

              {/* Why & How */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="glass-subcard rounded-xl p-4">
                  <div className="text-[11px] font-bold uppercase text-[#5145D8] mb-1">Why it works</div>
                  <p className="text-xs text-slate-700 leading-relaxed">{lesson.why}</p>
                </div>
                <div className="glass-subcard rounded-xl p-4">
                  <div className="text-[11px] font-bold uppercase text-[#2695F5] mb-1">How it works</div>
                  <p className="text-xs text-slate-700 leading-relaxed">{lesson.how}</p>
                </div>
              </div>

              {/* Visual Diagram */}
              {lesson.diagram && (
                <div className="glass-subcard rounded-xl p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-500 mb-3">Visual Concept Diagram</div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {lesson.diagram.nodes.map((node, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <div className="px-3.5 py-2 rounded-xl bg-white/90 border border-[#5145D8]/30 text-xs font-bold text-[#172033] shadow-xs">
                          {node}
                        </div>
                        {i < lesson.diagram.nodes.length - 1 && (
                          <span className="text-[#5145D8] font-bold">→</span>
                        )}
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-500 text-center mt-2">{lesson.diagram.caption}</p>
                </div>
              )}

              {/* Lesson Notes Generator */}
              {showNotes && (
                <div className="rounded-xl bg-[#5145D8]/8 border border-[#5145D8]/25 p-4 space-y-2">
                  <div className="text-xs font-extrabold text-[#5145D8]">Generated Revision Notes</div>
                  <ul className="space-y-1 text-xs text-[#172033]">
                    {lesson.lesson_notes.map((n, i) => (
                      <li key={i}>• {n}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Adaptive Checkpoint Question */}
            {lesson.checkpoint && (
              <div className="glass-card p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-[#5145D8]" />
                  <h3 className="text-base font-extrabold text-[#172033]">Adaptive Checkpoint Question</h3>
                </div>
                <p className="text-sm font-semibold text-[#172033]">{lesson.checkpoint.prompt}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {lesson.checkpoint.options.map((opt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={checkpointResult !== null}
                      onClick={() => submitCheckpoint(idx)}
                      className={`p-3 rounded-[10px] border text-left text-xs font-semibold transition-all ${
                        selectedOpt === idx
                          ? checkpointResult?.is_correct
                            ? 'bg-[#16A085]/15 border-[#16A085] text-[#16A085]'
                            : 'bg-[#DC5268]/15 border-[#DC5268] text-[#DC5268]'
                          : 'glass-subcard hover:bg-white/85 text-[#172033]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {checkpointResult && (
                  <div
                    className={`p-4 rounded-xl border space-y-2 ${
                      checkpointResult.is_correct
                        ? 'bg-[#16A085]/10 border-[#16A085]/30'
                        : 'bg-[#D99027]/10 border-[#D99027]/30'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-sm font-extrabold text-[#172033]">
                      {checkpointResult.is_correct ? (
                        <CheckCircle2 className="w-4 h-4 text-[#16A085]" />
                      ) : (
                        <XCircle className="w-4 h-4 text-[#D99027]" />
                      )}
                      <span>{checkpointResult.feedback.replace(/\*\*/g, '')}</span>
                    </div>
                    <p className="text-xs text-slate-700">{checkpointResult.explanation}</p>
                    {checkpointResult.recommended_level !== lesson.level && (
                      <button
                        type="button"
                        onClick={() => {
                          setLevel(checkpointResult.recommended_level)
                          fetchLesson(topic, checkpointResult.recommended_level, mode, checkpointResult.recommended_speed)
                        }}
                        className="mt-1 px-4 py-1.5 glass-btn-primary text-xs font-bold"
                      >
                        Continue to {checkpointResult.recommended_level} Level →
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            </>
          )}
          </div>

          {/* Right Column: Doubt-Clearing + Code Debugging Tutor */}
          <div className="space-y-5">
            {/* Ask Anything & Misconception Check — Full AI Doubt Chatbot */}
            <div className="glass-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#172033]">Ask Anything Chatbot</h3>
                <button
                  type="button"
                  onClick={() => setShowKeys((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg glass-btn-secondary text-[11px] font-bold text-[#5145D8]"
                >
                  <KeyRound className="w-3 h-3" /> API Keys
                </button>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 glass-input text-xs font-semibold"
                >
                  <option value="auto">Auto (Live Gemini from .env)</option>
                  <option value="gemini_flash">Gemini Flash ({flashModel})</option>
                  <option value="gemini_aragon">Gemini Aragon ({aragonModel})</option>
                  <option value="local">Local Professor (Offline)</option>
                </select>
              </div>

              {showKeys && (
                <div className="glass-subcard rounded-xl p-3 space-y-2.5 text-xs">
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Keys stay in your browser only (never committed)
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">Gemini Flash API Key &amp; Model ID</label>
                    <input
                      type="password"
                      value={flashKey}
                      onChange={(e) => setFlashKey(e.target.value)}
                      placeholder="Paste Gemini Flash API key..."
                      className="w-full px-2.5 py-1.5 glass-input text-xs"
                    />
                    <input
                      value={flashModel}
                      onChange={(e) => setFlashModel(e.target.value)}
                      placeholder="gemini-2.5-flash"
                      className="w-full px-2.5 py-1 glass-input text-[11px] font-mono"
                    />
                  </div>
                  <div className="space-y-1 pt-1">
                    <label className="font-bold text-slate-700">Gemini Aragon API Key &amp; Model ID</label>
                    <input
                      type="password"
                      value={aragonKey}
                      onChange={(e) => setAragonKey(e.target.value)}
                      placeholder="Paste Gemini Aragon API key..."
                      className="w-full px-2.5 py-1.5 glass-input text-xs"
                    />
                    <input
                      value={aragonModel}
                      onChange={(e) => setAragonModel(e.target.value)}
                      placeholder="gemini-2.5-pro"
                      className="w-full px-2.5 py-1 glass-input text-[11px] font-mono"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setFlashKey('')
                        setAragonKey('')
                        onToast('API keys cleared from browser.')
                      }}
                      className="text-[11px] font-bold text-[#DC5268] hover:underline"
                    >
                      Clear Keys
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowKeys(false)
                        onToast('API key settings saved in browser.')
                      }}
                      className="px-3 py-1 glass-btn-primary text-[11px] font-bold"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}

              {/* Chat Thread */}
              <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
                {doubts.length === 0 && (
                  <div className="glass-subcard rounded-xl p-3.5 text-xs text-slate-500">
                    Ask any doubt below! Replies explain step-by-step from <span className="font-bold text-[#172033]">Basic → Intermediate → Advanced</span> and catch misconceptions automatically.
                  </div>
                )}
                {doubts.map((d, i) => (
                  <div key={i} className="space-y-1.5">
                    <div className="flex justify-end">
                      <div className="max-w-[88%] rounded-2xl rounded-br-sm glass-btn-primary px-3 py-2 text-xs font-medium">
                        {d.q}
                      </div>
                    </div>
                    <div className={`rounded-2xl rounded-bl-sm p-3.5 text-xs space-y-1.5 ${d.misconception_detected ? 'bg-[#D99027]/10 border border-[#D99027]/35' : 'glass-subcard'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#5145D8]">
                          {d.engine || 'AI Professor'}
                        </span>
                      </div>
                      {d.misconception_detected && (
                        <div className="text-[10px] font-extrabold uppercase text-[#D99027] flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> Misconception Detected &amp; Corrected
                        </div>
                      )}
                      <RichAnswer
                        text={d.answer}
                        onSpeak={() => {
                          if ('speechSynthesis' in window) {
                            window.speechSynthesis.cancel()
                            window.speechSynthesis.speak(
                              new SpeechSynthesisUtterance(d.answer.replace(/```[\s\S]*?```/g, 'Code example omitted.').replace(/[`*]/g, '')),
                            )
                          }
                        }}
                      />
                      {d.api_error && (
                        <p className="text-[10px] text-[#DC5268] font-medium">
                          API note: Fell back to local engine ({d.api_error.slice(0, 90)})
                        </p>
                      )}
                    </div>
                  </div>
                ))}
                {doubtBusy && (
                  <div className="glass-subcard rounded-2xl px-3 py-2 text-xs text-slate-500 animate-pulse">
                    Thinking from Basic to Advanced...
                  </div>
                )}
                <div ref={doubtEndRef} />
              </div>

              <form onSubmit={askDoubt} className="space-y-2 pt-1 border-t border-white/60">
                <textarea
                  rows={2}
                  value={doubtInput}
                  onChange={(e) => setDoubtInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      askDoubt(e)
                    }
                  }}
                  placeholder="Ask any doubt (Enter to send)..."
                  className="w-full px-3 py-2 glass-input text-xs resize-none"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={(e) => askDoubt(e, 'If method overriding happens, must we use abstract?')}
                    className="flex-1 py-1.5 glass-btn-secondary text-[11px] font-bold text-[#5145D8]"
                  >
                    Try Example Doubt
                  </button>
                  <button type="submit" disabled={doubtBusy} className="px-4 py-1.5 glass-btn-primary text-xs font-bold inline-flex items-center gap-1">
                    <Send className="w-3.5 h-3.5" /> Send
                  </button>
                </div>
              </form>
            </div>

            {/* Code Playground & Debugging Tutor */}
            <form onSubmit={runDebugger} className="glass-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-[#172033] flex items-center gap-1.5">
                  <Code2 className="w-4 h-4 text-[#5145D8]" /> Code Playground &amp; Debugger
                </h3>
                <select value={debugLang} onChange={(e) => setDebugLang(e.target.value)} className="px-2 py-1 glass-input text-[11px] font-semibold">
                  <option value="java">Java</option>
                  <option value="python">Python</option>
                  <option value="javascript">JS</option>
                </select>
              </div>
              <textarea
                rows={6}
                value={debugCode}
                onChange={(e) => setDebugCode(e.target.value)}
                className="w-full px-3 py-2 glass-input font-mono text-[11px]"
              />
              <input
                value={debugErr}
                onChange={(e) => setDebugErr(e.target.value)}
                placeholder="Optional error message (e.g., NullPointerException)..."
                className="w-full px-3 py-1.5 glass-input text-xs"
              />
              <button type="submit" className="w-full py-2 glass-btn-teal text-xs font-bold inline-flex items-center justify-center gap-1.5">
                <Bug className="w-3.5 h-3.5" /> Analyze &amp; Debug Code
              </button>
              {debugResult && (
                <div className="glass-subcard rounded-xl p-3.5 space-y-2 text-xs">
                  {debugResult.engine && (
                    <div className="text-[9px] font-extrabold uppercase tracking-wider text-[#5145D8]">
                      {debugResult.engine}
                    </div>
                  )}
                  {debugResult.report ? (
                    <RichAnswer text={debugResult.report} />
                  ) : (
                    <>
                      {debugResult.diagnosis.map((h, i) => (
                        <p key={i} className="text-[#172033] font-medium leading-relaxed">• {h}</p>
                      ))}
                      <p className="text-[11px] text-slate-500 pt-1">{debugResult.fix_tip}</p>
                    </>
                  )}
                </div>
              )}
            </form>
          </div>
      </div>
    </div>
  )
}
