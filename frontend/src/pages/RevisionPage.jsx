import { Layers, Plus, RotateCw, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api'

export default function RevisionPage({ subjects, onToast }) {
  const [data, setData] = useState({ due_count: 0, total_count: 0, items: [] })
  const [flipped, setFlipped] = useState({})
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [topicId, setTopicId] = useState('')

  const allTopics = useMemo(
    () => subjects.flatMap((s) => s.topics.map((t) => ({ ...t, subject_name: s.subject_name }))),
    [subjects],
  )

  const load = () => api.getRevisionItems().then(setData).catch(() => {})

  useEffect(() => {
    load()
  }, [])

  const handleAdd = async (e) => {
    e.preventDefault()
    try {
      await api.createRevisionItem({
        topic_id: topicId ? Number(topicId) : null,
        front_text: front,
        back_text: back,
      })
      setFront('')
      setBack('')
      onToast('Flashcard added to Revision Centre!')
      load()
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  const handleReview = async (id, rating) => {
    try {
      const res = await api.reviewRevisionItem(id, rating)
      setFlipped((prev) => ({ ...prev, [id]: false }))
      onToast(`Next review scheduled in ${res.interval_days} day(s)`)
      load()
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  const handleDelete = async (id) => {
    await api.deleteRevisionItem(id)
    onToast('Card removed')
    load()
  }

  return (
    <div className="space-y-6">
      <div className="glass-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033] tracking-tight">Revision Centre</h1>
          <p className="text-sm text-slate-600 mt-1">
            Active-recall flashcards with spaced-repetition intervals tuned by your rating.
          </p>
        </div>
        <div className="flex gap-3">
          <div className="glass-subcard rounded-xl px-4 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-slate-400">Due Now</div>
            <div className="text-xl font-extrabold text-[#DC5268] tabular-nums">{data.due_count}</div>
          </div>
          <div className="glass-subcard rounded-xl px-4 py-2 text-center">
            <div className="text-[10px] font-bold uppercase text-slate-400">Total Cards</div>
            <div className="text-xl font-extrabold text-[#5145D8] tabular-nums">{data.total_count}</div>
          </div>
        </div>
      </div>

      {/* Add Card */}
      <form onSubmit={handleAdd} className="glass-card p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-4">
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Question / Prompt</label>
          <input
            type="text"
            required
            value={front}
            onChange={(e) => setFront(e.target.value)}
            placeholder="e.g., What is Banker's Algorithm?"
            className="w-full px-3 py-2 glass-input text-sm"
          />
        </div>
        <div className="md:col-span-4">
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Answer</label>
          <input
            type="text"
            required
            value={back}
            onChange={(e) => setBack(e.target.value)}
            placeholder="Short active-recall answer..."
            className="w-full px-3 py-2 glass-input text-sm"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Topic</label>
          <select value={topicId} onChange={(e) => setTopicId(e.target.value)} className="w-full px-2.5 py-2 glass-input text-xs font-medium">
            <option value="">General</option>
            {allTopics.map((t) => (
              <option key={t.id} value={t.id}>{t.subject_name} — {t.topic_name}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <button type="submit" className="w-full py-2 px-3 glass-btn-primary text-sm font-bold inline-flex items-center justify-center gap-1.5">
            <Plus className="w-4 h-4" /> Add Card
          </button>
        </div>
      </form>

      {/* Flashcards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.items.map((card) => {
          const isFlipped = Boolean(flipped[card.id])
          return (
            <div key={card.id} className="glass-card glass-card-hover p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: card.subject_color }} />
                    {card.subject_name} • {card.topic_name}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${card.is_due ? 'bg-[#DC5268]/12 text-[#DC5268]' : 'bg-[#16A085]/12 text-[#16A085]'}`}>
                      {card.is_due ? 'Due Now' : `Next: ${card.next_review}`}
                    </span>
                    <button type="button" onClick={() => handleDelete(card.id)} className="p-1 text-slate-400 hover:text-[#DC5268]">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setFlipped((prev) => ({ ...prev, [card.id]: !prev[card.id] }))}
                  className="w-full text-left glass-subcard rounded-xl p-5 min-h-[110px] flex flex-col justify-between hover:bg-white/80 transition-colors"
                >
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      {isFlipped ? 'Answer' : 'Question'}
                    </div>
                    <p className="text-sm font-semibold text-[#172033] leading-relaxed">
                      {isFlipped ? card.back_text : card.front_text}
                    </p>
                  </div>
                  <span className="text-[11px] font-bold text-[#5145D8] mt-3 inline-flex items-center gap-1">
                    <RotateCw className="w-3 h-3" /> Tap to flip
                  </span>
                </button>
              </div>

              {isFlipped && (
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'again', label: 'Again', cls: 'bg-[#DC5268]/12 text-[#DC5268] border-[#DC5268]/30' },
                    { id: 'hard', label: 'Hard', cls: 'bg-[#D99027]/12 text-[#D99027] border-[#D99027]/30' },
                    { id: 'good', label: 'Good', cls: 'bg-[#2695F5]/12 text-[#2695F5] border-[#2695F5]/30' },
                    { id: 'easy', label: 'Easy', cls: 'bg-[#16A085]/12 text-[#16A085] border-[#16A085]/30' },
                  ].map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => handleReview(card.id, btn.id)}
                      className={`py-2 rounded-[10px] border text-xs font-bold hover:brightness-95 transition-all ${btn.cls}`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
        {data.items.length === 0 && (
          <div className="md:col-span-2 glass-card p-12 text-center text-sm text-slate-500">
            <Layers className="w-8 h-8 text-[#5145D8] mx-auto mb-2 opacity-60" />
            Add flashcards above to begin spaced-repetition review.
          </div>
        )}
      </div>
    </div>
  )
}
