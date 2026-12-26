import { Code2, Eye, GitBranch, Lightbulb, Sparkles, Volume2, Wand2 } from 'lucide-react'
import { useState } from 'react'
import { api } from '../lib/api'

const STUDIO_TABS = [
  { id: 'simplify', label: 'Concept Simplifier', icon: Lightbulb },
  { id: 'mindmap', label: 'Mind Map & Diagram', icon: GitBranch },
  { id: 'code', label: 'Code Assistant', icon: Code2 },
  { id: 'convert', label: 'Mode Converter', icon: Wand2 },
]

export default function LearningStudioPage({ onToast }) {
  const [tab, setTab] = useState('simplify')
  const [visualMode, setVisualMode] = useState(true)

  //, Simplifier
  const [topic, setTopic] = useState('TCP Congestion Control')
  const [level, setLevel] = useState('beginner')
  const [simplified, setSimplified] = useState(null)

  //,, Mind Map & Diagram
  const [mapTopic, setMapTopic] = useState('Multithreading in Java')
  const [mindmap, setMindmap] = useState(null)

  // Code Assistant
  const [codeLang, setCodeLang] = useState('python')
  const [codeText, setCodeText] = useState('def factorial(n):\n    if n <= 1:\n        return 1\n    return n * factorial(n - 1)\nprint(factorial(5))')
  const [codeResult, setCodeResult] = useState(null)

  //, Notes Converter
  const [notesText, setNotesText] = useState('Deadlock occurs when four conditions hold simultaneously: mutual exclusion, hold and wait, no preemption, and circular wait. Breaking any one condition prevents deadlock.')
  const [convertMode, setConvertMode] = useState('flashcards')
  const [converted, setConverted] = useState(null)

  const [busy, setBusy] = useState(false)

  const runSimplify = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      setSimplified(await api.simplifyConcept(topic, level))
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const runMindmap = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      setMindmap(await api.generateMindMap(mapTopic))
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const runCode = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      setCodeResult(await api.explainCode(codeText, codeLang))
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const runConvert = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      setConverted(await api.convertNotes(notesText, convertMode))
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const speakAudioLesson = (text) => {
    if (!('speechSynthesis' in window)) return onToast('Text-to-speech unavailable in this browser', 'error')
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text))
  }

  return (
    <div className="space-y-6">
      <div className="glass-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#5145D8] bg-[#5145D8]/10 px-2.5 py-1 rounded-full mb-2">
            <Sparkles className="w-3 h-3" /> AI Powered
          </div>
          <h1 className="text-2xl font-extrabold text-[#172033] tracking-tight">AI Learning Studio</h1>
          <p className="text-sm text-slate-600 mt-1">
            Simplify concepts, visualize mind maps &amp; diagrams, explain code line by line, and convert notes into active learning modes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setVisualMode((v) => !v)}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-[10px] text-xs font-bold shrink-0 ${
            visualMode ? 'glass-btn-teal' : 'glass-btn-secondary'
          }`}
        >
          <Eye className="w-4 h-4" />
          Visual Mode {visualMode ? 'ON' : 'OFF'}
        </button>
      </div>

      {/* Sub Tabs */}
      <div className="flex flex-wrap gap-2">
        {STUDIO_TABS.map((t) => {
          const Icon = t.icon
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-[10px] text-xs font-bold inline-flex items-center gap-2 border transition-all ${
                active ? 'glass-btn-primary' : 'glass-btn-secondary'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          )
        })}
      </div>

      {/* & #5: Concept Simplifier + Example Generator */}
      {tab === 'simplify' && (
        <div className="space-y-4">
          <form onSubmit={runSimplify} className="glass-card p-6 grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
            <div className="md:col-span-6">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Topic / Concept</label>
              <input value={topic} onChange={(e) => setTopic(e.target.value)} required className="w-full px-3.5 py-2.5 glass-input text-sm" />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Explanation Level</label>
              <select value={level} onChange={(e) => setLevel(e.target.value)} className="w-full px-3.5 py-2.5 glass-input text-sm font-medium">
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <button type="submit" disabled={busy} className="w-full py-2.5 glass-btn-primary text-sm font-bold">
                {busy ? 'Generating...' : 'Simplify Concept'}
              </button>
            </div>
          </form>

          {simplified && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="glass-card p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-[#172033]">{simplified.topic}</h3>
                    {simplified.engine && (
                      <div className="text-[10px] font-semibold text-slate-400 mt-0.5">{simplified.engine}</div>
                    )}
                  </div>
                  <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#5145D8]/12 text-[#5145D8]">
                    {simplified.level}
                  </span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{simplified.explanation}</p>
                <ul className="space-y-1.5 pt-2">
                  {simplified.key_takeaways.map((k, i) => (
                    <li key={i} className="text-xs font-medium text-[#172033] glass-subcard rounded-lg px-3 py-2">
                      {i + 1}. {k}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="glass-card p-6 space-y-3">
                <h3 className="text-sm font-extrabold uppercase tracking-wide text-[#16A085]">Real-World Analogy &amp; Example</h3>
                <p className="text-sm text-slate-700 leading-relaxed">{simplified.real_world_example}</p>
                <button type="button" onClick={() => speakAudioLesson(`${simplified.explanation} ${simplified.real_world_example}`)} className="inline-flex items-center gap-1.5 px-3.5 py-2 glass-btn-secondary text-xs font-bold text-[#5145D8]">
                  <Volume2 className="w-3.5 h-3.5" /> Read Aloud
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/*,, #7: Mind Map & Educational Diagram */}
      {tab === 'mindmap' && (
        <div className="space-y-4">
          <form onSubmit={runMindmap} className="glass-card p-5 flex flex-col sm:flex-row gap-3">
            <input value={mapTopic} onChange={(e) => setMapTopic(e.target.value)} required placeholder="Enter a topic for mind map..." className="flex-1 px-3.5 py-2.5 glass-input text-sm" />
            <button type="submit" disabled={busy} className="px-5 py-2.5 glass-btn-primary text-sm font-bold">
              Generate Mind Map
            </button>
          </form>

          {mindmap && (
            <div className="glass-card p-6 space-y-4">
              {visualMode && (
                <div className="w-full overflow-x-auto pb-2">
                  <svg viewBox="0 0 820 300" className="w-full min-w-[600px] h-64">
                    <defs>
                      <linearGradient id="mmGrad" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#5145D8" />
                        <stop offset="100%" stopColor="#6D5CE7" />
                      </linearGradient>
                    </defs>
                    {mindmap.branches.map((b, i) => {
                      const pos = [
                        { x: 150, y: 65 },
                        { x: 670, y: 65 },
                        { x: 150, y: 235 },
                        { x: 670, y: 235 },
                      ][i]
                      return (
                        <g key={b.label}>
                          <line x1="410" y1="150" x2={pos.x} y2={pos.y} stroke="#6D5CE7" strokeOpacity="0.45" strokeWidth="2.5" />
                          <rect x={pos.x - 95} y={pos.y - 24} width="190" height="48" rx="12" fill="rgba(255,255,255,0.88)" stroke="#5145D8" strokeWidth="1.5" />
                          <text x={pos.x} y={pos.y + 4} textAnchor="middle" fontSize="13" fontWeight="700" fill="#172033">
                            {b.label}
                          </text>
                        </g>
                      )
                    })}
                    <rect x="305" y="122" width="210" height="56" rx="16" fill="url(#mmGrad)" />
                    <text x="410" y="154" textAnchor="middle" fontSize="13" fontWeight="800" fill="#FFFFFF">
                      {mindmap.center.slice(0, 26)}
                    </text>
                  </svg>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {mindmap.branches.map((b) => (
                  <div key={b.label} className="glass-subcard rounded-xl p-4">
                    <div className="text-xs font-extrabold text-[#5145D8] mb-2">{b.label}</div>
                    <ul className="space-y-1 text-xs text-slate-700">
                      {b.children.map((c) => (
                        <li key={c}>• {c}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* #6: Code Learning Assistant */}
      {tab === 'code' && (
        <div className="space-y-4">
          <form onSubmit={runCode} className="glass-card p-6 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <label className="text-xs font-bold text-slate-700">Paste Code for Line-by-Line Explanation</label>
              <select value={codeLang} onChange={(e) => setCodeLang(e.target.value)} className="px-3 py-1.5 glass-input text-xs font-semibold">
                <option value="python">Python</option>
                <option value="java">Java</option>
                <option value="javascript">JavaScript</option>
                <option value="c">C / C++</option>
              </select>
            </div>
            <textarea rows={6} value={codeText} onChange={(e) => setCodeText(e.target.value)} className="w-full px-3.5 py-2.5 glass-input font-mono text-xs" />
            <button type="submit" disabled={busy} className="px-5 py-2.5 glass-btn-primary text-sm font-bold">
              Explain Code Line by Line
            </button>
          </form>

          {codeResult && (
            <div className="glass-card p-5 space-y-2">
              <div className="text-xs font-bold text-[#16A085] mb-2">{codeResult.summary}</div>
              {codeResult.lines.map((ln) => (
                <div key={ln.line} className="grid grid-cols-1 md:grid-cols-2 gap-3 p-2.5 rounded-xl glass-subcard items-center">
                  <pre className="text-xs font-mono text-[#172033] overflow-x-auto">
                    <span className="text-slate-400 mr-2">{ln.line}</span>
                    {ln.code}
                  </pre>
                  <p className="text-xs text-slate-600">{ln.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* & #8: Notes Mode Converter */}
      {tab === 'convert' && (
        <div className="space-y-4">
          <form onSubmit={runConvert} className="glass-card p-6 space-y-3">
            <label className="text-xs font-bold text-slate-700">Paste Study Notes</label>
            <textarea rows={4} value={notesText} onChange={(e) => setNotesText(e.target.value)} className="w-full px-3.5 py-2.5 glass-input text-sm" />
            <div className="flex flex-wrap items-center gap-2.5">
              {['summary', 'flashcards', 'quiz', 'audio'].map((m) => (
                <button key={m} type="button" onClick={() => setConvertMode(m)} className={`px-3.5 py-1.5 rounded-full text-xs font-bold capitalize border ${convertMode === m ? 'glass-btn-primary' : 'glass-btn-secondary'}`}>
                  {m}
                </button>
              ))}
              <button type="submit" disabled={busy} className="ml-auto px-5 py-2 glass-btn-teal text-xs font-bold">
                Convert Notes
              </button>
            </div>
          </form>

          {converted && (
            <div className="glass-card p-6">
              {converted.mode === 'summary' && (
                <ul className="space-y-2 text-sm text-[#172033]">
                  {converted.bullets.map((b, i) => (
                    <li key={i} className="glass-subcard p-3 rounded-xl">• {b}</li>
                  ))}
                </ul>
              )}
              {converted.mode === 'flashcards' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {converted.cards.map((c, i) => (
                    <div key={i} className="glass-subcard p-4 rounded-xl">
                      <div className="text-[10px] font-bold uppercase text-[#5145D8]">Learning Card {i + 1}</div>
                      <p className="text-sm font-bold text-[#172033] mt-1">{c.front}</p>
                      <p className="text-xs text-slate-600 mt-1.5">{c.back}</p>
                    </div>
                  ))}
                </div>
              )}
              {converted.mode === 'quiz' && (
                <div className="space-y-3">
                  {converted.questions.map((q) => (
                    <div key={q.q} className="glass-subcard p-4 rounded-xl">
                      <p className="text-sm font-bold text-[#172033]">Q{q.q}. {q.prompt}</p>
                      <p className="text-xs text-[#16A085] font-bold mt-1">Answer: {q.answer}</p>
                    </div>
                  ))}
                </div>
              )}
              {converted.mode === 'audio' && (
                <div className="space-y-3">
                  <p className="text-sm text-slate-700 leading-relaxed">{converted.script}</p>
                  <button type="button" onClick={() => speakAudioLesson(converted.script)} className="inline-flex items-center gap-2 px-4 py-2 glass-btn-primary text-xs font-bold">
                    <Volume2 className="w-4 h-4" /> Play Audio Lesson
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
