import { Mic, MicOff, Send, Sparkles, Volume2, VolumeX } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'

const INITIAL_PROMPTS = [
  'What should I study today?',
  'Which topics need revision most?',
]

export default function AssistantPage({ user }) {
  const welcome = {
    role: 'assistant',
    content: `Hi ${user?.name?.split(' ')[0] || 'there'}! I am your Voice-Based AI Chatbot. Speak using the microphone button or type below — I analyze your live subjects, deadlines, confidence ratings, and timetable.`,
  }
  const [messages, setMessages] = useState([welcome])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [prompts, setPrompts] = useState(INITIAL_PROMPTS)
  const [listening, setListening] = useState(false)
  const [speakReplies, setSpeakReplies] = useState(true)
  const [voiceNote, setVoiceNote] = useState('')
  const recognitionRef = useRef(null)
  const bottomRef = useRef(null)

  useEffect(() => {
    api
      .getAssistantHistory()
      .then((res) => {
        if (res.messages?.length) {
          setMessages([welcome, ...res.messages])
        }
      })
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const speakText = (text) => {
    if (!speakReplies || typeof window === 'undefined' || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const clean = text.replace(/\*\*/g, '').replace(/[•]/g, '')
    const utter = new SpeechSynthesisUtterance(clean)
    utter.rate = 1.02
    window.speechSynthesis.speak(utter)
  }

  const sendMessage = async (text) => {
    const trimmed = text.trim()
    if (!trimmed || loading) return

    setMessages((prev) => [...prev, { role: 'user', content: trimmed }])
    setInput('')
    setLoading(true)
    try {
      const res = await api.chatAssistant(trimmed)
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.reply, referenced: res.referenced_tasks },
      ])
      speakText(res.reply)
      if (res.suggested_prompts?.length) {
        setPrompts(res.suggested_prompts)
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Sorry, I could not process that: ${err.message}` },
      ])
    } finally {
      setLoading(false)
    }
  }

  const toggleVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setVoiceNote('Voice input is not supported in this browser. Try Chrome or Edge.')
      return
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop()
      setListening(false)
      return
    }
    setVoiceNote('')
    const rec = new SpeechRecognition()
    rec.lang = 'en-US'
    rec.interimResults = false
    rec.maxAlternatives = 1

    rec.onstart = () => setListening(true)
    rec.onend = () => setListening(false)
    rec.onerror = (e) => {
      setListening(false)
      setVoiceNote(`Voice error: ${e.error}. Check microphone permissions.`)
    }
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || ''
      if (transcript) {
        setInput(transcript)
        sendMessage(transcript)
      }
    }
    recognitionRef.current = rec
    rec.start()
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    sendMessage(input)
  }

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="glass-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#2695F5] bg-[#2695F5]/10 px-2.5 py-1 rounded-full mb-2">
            <Sparkles className="w-3 h-3" />
            Voice-Based AI Chatbot
          </div>
          <h1 className="text-2xl font-extrabold text-[#172033] tracking-tight">
            AI Chatbot
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Talk or type to ask what to study next, why tasks rank higher, or how to revise effectively.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (speakReplies && 'speechSynthesis' in window) window.speechSynthesis.cancel()
            setSpeakReplies((prev) => !prev)
          }}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] text-xs font-bold shrink-0 ${
            speakReplies ? 'glass-btn-teal' : 'glass-btn-secondary'
          }`}
        >
          {speakReplies ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          {speakReplies ? 'Voice Replies ON' : 'Voice Replies OFF'}
        </button>
      </div>

      {voiceNote && (
        <div className="glass-subcard rounded-xl px-4 py-2.5 text-xs font-semibold text-[#D99027]">
          {voiceNote}
        </div>
      )}

      <div className="glass-panel rounded-2xl flex flex-col h-[540px] overflow-hidden">
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'glass-btn-primary rounded-br-sm font-medium'
                    : 'glass-subcard text-[#172033] rounded-bl-sm'
                }`}
              >
                {msg.content.replace(/\*\*/g, '')}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="glass-subcard rounded-2xl px-4 py-3 text-sm font-medium text-slate-500 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#5145D8] animate-pulse" />
                Checking your timetable &amp; priority scores...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Prompt Chips */}
        <div className="px-4 py-3 border-t border-white/60 flex gap-2 overflow-x-auto bg-white/25">
          {prompts.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => sendMessage(p)}
              className="shrink-0 text-xs font-bold px-3.5 py-1.5 rounded-full glass-btn-secondary text-[#5145D8]"
            >
              {p}
            </button>
          ))}
        </div>

        {/* Voice + Text Input */}
        <form onSubmit={handleSubmit} className="p-4 border-t border-white/60 flex gap-2.5 bg-white/30">
          <button
            type="button"
            onClick={toggleVoice}
            title={listening ? 'Stop listening' : 'Speak your question'}
            className={`px-3.5 py-2.5 rounded-[10px] font-bold text-sm inline-flex items-center gap-1.5 shrink-0 transition-all ${
              listening
                ? 'bg-[#DC5268] text-white shadow-lg animate-pulse'
                : 'glass-btn-secondary text-[#5145D8]'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span className="hidden sm:inline">{listening ? 'Listening...' : 'Voice'}</span>
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={listening ? 'Listening to your voice...' : 'Ask what to study next, or tap Voice...'}
            className="flex-1 px-4 py-2.5 glass-input text-sm"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-5 py-2.5 glass-btn-primary font-bold text-sm inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </div>
    </div>
  )
}
