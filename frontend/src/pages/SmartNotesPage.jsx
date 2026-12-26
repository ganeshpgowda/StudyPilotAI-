import { BookText, Download, FileText, NotebookPen, Sparkles, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import RichAnswer from '../components/RichAnswer'
import { api, getToken } from '../lib/api'

const NOTE_TYPES = [
  {
    id: 'short',
    label: 'Short Notes',
    desc: 'Crisp bullet points for 2-minute revision',
    icon: NotebookPen,
    badge: 'bg-[#5145D8]/12 text-[#5145D8]',
  },
  {
    id: 'complete',
    label: 'Complete Notes',
    desc: 'In-depth structured notes, examples & exam traps',
    icon: BookText,
    badge: 'bg-[#2695F5]/12 text-[#2695F5]',
  },
  {
    id: 'summary',
    label: 'Summary Notes',
    desc: 'Ultra-concise takeaway + quick memory cue',
    icon: FileText,
    badge: 'bg-[#16A085]/12 text-[#16A085]',
  },
]

export default function SmartNotesPage({ subjects, onToast }) {
  const [notes, setNotes] = useState([])
  const [filter, setFilter] = useState('all')
  const [topic, setTopic] = useState('')
  const [noteType, setNoteType] = useState('complete')
  const [subjectId, setSubjectId] = useState('')
  const [sourceText, setSourceText] = useState('')
  const [generating, setGenerating] = useState(false)

  const load = (f = filter) =>
    api
      .getSmartNotes(f === 'all' ? '' : f)
      .then(setNotes)
      .catch(() => {})

  useEffect(() => {
    load(filter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter])

  const handleGenerate = async (e) => {
    e.preventDefault()
    if (!topic.trim() || generating) return
    setGenerating(true)
    try {
      const created = await api.generateSmartNote({
        topic: topic.trim(),
        note_type: noteType,
        subject_id: subjectId ? Number(subjectId) : null,
        source_text: sourceText.trim(),
      })
      setNotes((prev) => [created, ...prev])
      setTopic('')
      setSourceText('')
      onToast(`${NOTE_TYPES.find((t) => t.id === noteType)?.label} created!`)
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setGenerating(false)
    }
  }

  const handleExpandComplete = async (note) => {
    setGenerating(true)
    try {
      const created = await api.generateSmartNote({
        topic: note.topic,
        note_type: 'complete',
        subject_id: note.subject_id || null,
        source_text: '',
      })
      setNotes((prev) => [created, ...prev])
      onToast(`Generated deep Complete Notes for "${note.topic}"!`)
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setGenerating(false)
    }
  }

  const handleDelete = async (id) => {
    try {
      await api.deleteSmartNote(id)
      setNotes((prev) => prev.filter((n) => n.id !== id))
      onToast('Note deleted')
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  const handleDownload = async (note, format = 'pdf') => {
    try {
      const token = getToken()
      const res = await fetch(`/api/v1/smartnotes/${note.id}/${format}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (!res.ok) throw new Error(`Could not generate ${format.toUpperCase()}`)
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const safeName = note.topic.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'smartnote'
      a.download = `${safeName}-${note.note_type}-notes.${format}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      onToast(`${format === 'docx' ? 'Word (.docx)' : 'PDF'} downloaded!`)
    } catch (err) {
      onToast(err.message || `Failed to download ${format.toUpperCase()}`, 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="glass-card p-6">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#5145D8] bg-[#5145D8]/10 px-2.5 py-1 rounded-full mb-2">
          <Sparkles className="w-3 h-3" />
          Short • Complete • Summary
        </div>
        <h1 className="text-2xl font-extrabold text-[#172033] tracking-tight">SmartNotes</h1>
        <p className="text-sm text-slate-600 mt-1">
          Generate and save structured <strong>Short Notes</strong>, <strong>Complete Notes</strong>, and <strong>Summary Notes</strong> for any topic or pasted lecture text.
        </p>
      </div>

      {/* Note Type Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {NOTE_TYPES.map((nt) => {
          const Icon = nt.icon
          const selected = noteType === nt.id
          return (
            <button
              key={nt.id}
              type="button"
              onClick={() => setNoteType(nt.id)}
              className={`glass-card p-5 text-left transition-all ${
                selected ? 'glass-nav-active ring-2 ring-[#5145D8]/30' : 'hover:bg-white/80'
              }`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${nt.badge}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="text-sm font-extrabold text-[#172033]">{nt.label}</div>
              <p className="text-xs text-slate-500 mt-0.5">{nt.desc}</p>
            </button>
          )
        })}
      </div>

      {/* Generator Form */}
      <form onSubmit={handleGenerate} className="glass-card p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
          <div className="md:col-span-6">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Topic Name</label>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              required
              placeholder="e.g., Inheritance in Java, TCP Congestion Control, Eigenvalues..."
              className="w-full px-3.5 py-2.5 glass-input text-sm"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Subject (optional)</label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full px-3 py-2.5 glass-input text-sm font-medium"
            >
              <option value="">General</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.subject_name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={generating}
              className="w-full py-2.5 px-4 glass-btn-primary text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              {generating ? 'Generating...' : `Create ${NOTE_TYPES.find((t) => t.id === noteType)?.label}`}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Optional Lecture / Textbook Text
          </label>
          <textarea
            rows={3}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Paste raw notes or paragraphs here to turn them into clean Short, Complete, or Summary Notes..."
            className="w-full px-3.5 py-2.5 glass-input text-sm"
          />
        </div>
      </form>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: 'All Notes' },
          { id: 'short', label: 'Short Notes' },
          { id: 'complete', label: 'Complete Notes' },
          { id: 'summary', label: 'Summary Notes' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`px-4 py-1.5 rounded-full text-xs font-bold border transition-all ${
              filter === item.id ? 'glass-btn-primary' : 'glass-btn-secondary'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Saved Notes List */}
      <div className="space-y-4">
        {notes.map((note) => {
          const meta = NOTE_TYPES.find((t) => t.id === note.note_type) || NOTE_TYPES[0]
          return (
            <div key={note.id} className="glass-card p-6 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/60">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${meta.badge}`}>
                      {meta.label}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: note.subject_color }} />
                      {note.subject_name}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400">{note.engine}</span>
                  </div>
                  <h2 className="text-base font-extrabold text-[#172033] mt-1">{note.topic}</h2>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  {note.note_type !== 'complete' && (
                    <button
                      type="button"
                      disabled={generating}
                      onClick={() => handleExpandComplete(note)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 glass-btn-primary text-xs font-bold disabled:opacity-60"
                      title="Generate full 10-section deep Complete Notes"
                    >
                      <Sparkles className="w-3.5 h-3.5" /> Expand Deep
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDownload(note, 'pdf')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 glass-btn-secondary text-xs font-bold"
                    title="Download as PDF"
                  >
                    <Download className="w-3.5 h-3.5" /> PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(note, 'docx')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 glass-btn-secondary text-xs font-bold text-[#2695F5]"
                    title="Download as Word Document (.docx)"
                  >
                    <FileText className="w-3.5 h-3.5" /> Word
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(note.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-[#DC5268] hover:bg-white/70"
                    title="Delete note"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <RichAnswer
                text={note.content}
                onSpeak={() => {
                  if ('speechSynthesis' in window) {
                    window.speechSynthesis.cancel()
                    window.speechSynthesis.speak(
                      new SpeechSynthesisUtterance(
                        note.content.replace(/```[\s\S]*?```/g, 'Code example omitted.').replace(/[`*#]/g, ''),
                      ),
                    )
                  }
                }}
              />
            </div>
          )
        })}

        {notes.length === 0 && (
          <div className="glass-card p-12 text-center text-sm text-slate-500">
            No saved SmartNotes yet — enter a topic above to generate Short, Complete, or Summary Notes!
          </div>
        )}
      </div>
    </div>
  )
}
