import { BookOpen, Flag, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { api } from '../lib/api'
import { difficultyBadge } from '../lib/format'

const COLORS = ['#4f46e5', '#0d9488', '#d97706', '#e11d48', '#0284c7', '#7c3aed']

export default function SubjectsPage({ subjects, onRefresh, onToast }) {
  const [subjectName, setSubjectName] = useState('')
  const [subjectDesc, setSubjectDesc] = useState('')
  const [subjectColor, setSubjectColor] = useState(COLORS[0])
  const [saving, setSaving] = useState(false)

  const [topicForms, setTopicForms] = useState({})
  const [activeSubjectId, setActiveSubjectId] = useState(null)

  const handleAddSubject = async (e) => {
    e.preventDefault()
    if (!subjectName.trim() || saving) return
    setSaving(true)
    try {
      await api.createSubject({
        subject_name: subjectName.trim(),
        description: subjectDesc.trim(),
        color: subjectColor,
      })
      setSubjectName('')
      setSubjectDesc('')
      onToast('Subject added!')
      await onRefresh()
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteSubject = async (id, name) => {
    if (!window.confirm(`Delete "${name}" and all its topics/tasks?`)) return
    try {
      await api.deleteSubject(id)
      onToast('Subject removed')
      await onRefresh()
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  const getForm = (subjectId) =>
    topicForms[subjectId] || {
      topic_name: '',
      difficulty: 'Medium',
      estimated_hours: 2,
      importance: 3,
      confidence: 3,
      needs_revision: false,
    }

  const updateForm = (subjectId, patch) => {
    setTopicForms((prev) => ({ ...prev, [subjectId]: { ...getForm(subjectId), ...patch } }))
  }

  const handleAddTopic = async (e, subjectId) => {
    e.preventDefault()
    const form = getForm(subjectId)
    if (!form.topic_name.trim() || saving) return
    setSaving(true)
    try {
      await api.createTopic({
        subject_id: subjectId,
        topic_name: form.topic_name.trim(),
        difficulty: form.difficulty,
        estimated_hours: Number(form.estimated_hours),
        importance: Number(form.importance),
        confidence: Number(form.confidence),
        needs_revision: Boolean(form.needs_revision),
      })
      updateForm(subjectId, { topic_name: '' })
      setActiveSubjectId(null)
      onToast('Topic added!')
      await onRefresh()
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleRevision = async (topic) => {
    try {
      await api.updateTopic(topic.id, { needs_revision: !topic.needs_revision })
      onToast(topic.needs_revision ? 'Revision flag cleared' : 'Flagged for revision')
      await onRefresh()
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  const handleDeleteTopic = async (topicId) => {
    try {
      await api.deleteTopic(topicId)
      onToast('Topic removed')
      await onRefresh()
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-3xl p-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Subjects &amp; Topics
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Organize your syllabus with difficulty, estimated study hours, importance, and confidence ratings.
        </p>
      </div>

      {/* Add Subject Form */}
      <form
        onSubmit={handleAddSubject}
        className="glass-card rounded-3xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end"
      >
        <div className="md:col-span-4">
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Subject Name</label>
          <input
            type="text"
            required
            value={subjectName}
            onChange={(e) => setSubjectName(e.target.value)}
            placeholder="e.g., Operating Systems"
            className="w-full px-3.5 py-2.5 rounded-xl glass-input text-sm"
          />
        </div>
        <div className="md:col-span-4">
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Short Description</label>
          <input
            type="text"
            value={subjectDesc}
            onChange={(e) => setSubjectDesc(e.target.value)}
            placeholder="Optional overview..."
            className="w-full px-3.5 py-2.5 rounded-xl glass-input text-sm"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Accent Color</label>
          <div className="flex items-center gap-1.5 h-[42px]">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Select color ${c}`}
                onClick={() => setSubjectColor(c)}
                className={`w-6 h-6 rounded-full transition-transform border-2 border-white shadow-sm ${
                  subjectColor === c ? 'ring-2 ring-slate-700 scale-110' : ''
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl glass-btn-primary text-sm font-bold disabled:opacity-60"
          >
            <Plus className="w-4 h-4" /> Add Subject
          </button>
        </div>
      </form>

      {/* Subject Cards */}
      {subjects.length === 0 ? (
        <div className="glass-card rounded-3xl p-12 text-center">
          <BookOpen className="w-9 h-9 text-indigo-400 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-800">No subjects yet</p>
          <p className="text-xs text-slate-500 mt-1">Add your first subject above to start organizing topics and deadlines.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {subjects.map((subject) => {
            const isAdding = activeSubjectId === subject.id
            const form = getForm(subject.id)

            return (
              <div key={subject.id} className="glass-card glass-card-hover rounded-3xl p-5 sm:p-6 flex flex-col">
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/60">
                  <div className="flex items-start gap-3">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-md"
                      style={{ backgroundColor: subject.color }}
                    >
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900">{subject.subject_name}</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {subject.description || `${subject.topics.length} topic(s)`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveSubjectId(isAdding ? null : subject.id)}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold glass-btn-secondary text-indigo-700 inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Topic
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSubject(subject.id, subject.subject_name)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-white/70"
                      title="Delete subject"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {isAdding && (
                  <form
                    onSubmit={(e) => handleAddTopic(e, subject.id)}
                    className="mt-4 p-4 rounded-2xl glass-subcard space-y-3"
                  >
                    <input
                      type="text"
                      required
                      placeholder="Topic name (e.g., Process Synchronization)"
                      value={form.topic_name}
                      onChange={(e) => updateForm(subject.id, { topic_name: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl glass-input text-sm"
                    />
                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label className="text-[11px] font-bold text-slate-600">Difficulty</label>
                        <select
                          value={form.difficulty}
                          onChange={(e) => updateForm(subject.id, { difficulty: e.target.value })}
                          className="w-full mt-1 px-2.5 py-1.5 rounded-xl glass-input text-xs font-medium"
                        >
                          <option>Low</option>
                          <option>Medium</option>
                          <option>High</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-600">Est. Hours</label>
                        <input
                          type="number"
                          step={0.5}
                          min={0.5}
                          max={20}
                          value={form.estimated_hours}
                          onChange={(e) => updateForm(subject.id, { estimated_hours: e.target.value })}
                          className="w-full mt-1 px-2.5 py-1.5 rounded-xl glass-input text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-600">Importance</label>
                        <input
                          type="number"
                          min={1}
                          max={5}
                          value={form.importance}
                          onChange={(e) => updateForm(subject.id, { importance: e.target.value })}
                          className="w-full mt-1 px-2.5 py-1.5 rounded-xl glass-input text-xs tabular-nums"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveSubjectId(null)}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-white/60"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-3.5 py-1.5 rounded-xl glass-btn-primary text-xs font-bold disabled:opacity-60"
                      >
                        Save Topic
                      </button>
                    </div>
                  </form>
                )}

                <div className="mt-4 space-y-2.5 flex-1">
                  {subject.topics.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-6 text-center">No topics added yet.</p>
                  ) : (
                    subject.topics.map((topic) => (
                      <div
                        key={topic.id}
                        className="flex items-center justify-between gap-3 p-3.5 rounded-2xl glass-subcard"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-slate-900 truncate">{topic.topic_name}</span>
                            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${difficultyBadge(topic.difficulty)}`}>
                              {topic.difficulty}
                            </span>
                            {topic.needs_revision && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 border border-amber-300/60">
                                Needs Revision
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-medium text-slate-500 mt-0.5 tabular-nums">
                            {topic.estimated_hours}h • Importance {topic.importance}/5 • Confidence {topic.confidence}/5
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleRevision(topic)}
                            title="Toggle revision flag"
                            className={`p-2 rounded-xl transition-colors ${
                              topic.needs_revision
                                ? 'text-amber-700 bg-amber-500/15 hover:bg-amber-500/25'
                                : 'text-slate-400 hover:text-amber-600 hover:bg-white/70'
                            }`}
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTopic(topic.id)}
                            title="Delete topic"
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-white/70"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
