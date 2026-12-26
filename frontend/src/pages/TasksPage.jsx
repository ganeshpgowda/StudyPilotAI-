import { CheckCircle2, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api'
import { daysUntil, defaultDeadlineInput, difficultyBadge, formatDate, priorityBadge } from '../lib/format'

export default function TasksPage({ subjects, tasks, onRefresh, onToast }) {
  const allTopics = useMemo(
    () =>
      subjects.flatMap((s) =>
        s.topics.map((t) => ({ ...t, subject_name: s.subject_name, subject_color: s.color })),
      ),
    [subjects],
  )

  const [title, setTitle] = useState('')
  const [topicId, setTopicId] = useState('')
  const [taskType, setTaskType] = useState('Assignment')
  const [deadline, setDeadline] = useState(defaultDeadlineInput(4))
  const [estimatedHours, setEstimatedHours] = useState(2)
  const [filter, setFilter] = useState('all')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (allTopics.length === 0) {
      setTopicId('')
      return
    }
    const exists = allTopics.some((t) => String(t.id) === String(topicId))
    if (!exists) {
      setTopicId(String(allTopics[0].id))
    }
  }, [allTopics, topicId])

  const filteredTasks = useMemo(() => {
    if (filter === 'pending') return tasks.filter((t) => t.status !== 'completed')
    if (filter === 'completed') return tasks.filter((t) => t.status === 'completed')
    return tasks
  }, [tasks, filter])

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!topicId) {
      onToast('Create a subject and topic first.', 'error')
      return
    }
    if (saving) return
    setSaving(true)
    try {
      await api.createTask({
        topic_id: Number(topicId),
        title: title.trim(),
        task_type: taskType,
        deadline: `${deadline}T23:59:00`,
        estimated_hours: Number(estimatedHours),
      })
      setTitle('')
      onToast('Task created & priority scored!')
      await onRefresh()
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleStatus = async (task) => {
    const next = task.status === 'completed' ? 'pending' : 'completed'
    try {
      await api.updateTask(task.id, { status: next })
      onToast(next === 'completed' ? 'Task marked complete' : 'Task reopened')
      await onRefresh()
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  const handleDelete = async (taskId) => {
    try {
      await api.deleteTask(taskId)
      onToast('Task deleted')
      await onRefresh()
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-3xl p-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Tasks &amp; Deadlines
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Organize your assignments, exams, and study goals — tasks are automatically prioritized by urgency, difficulty, importance, and revision need.
        </p>
      </div>

      {/* Create Task Form */}
      <form
        onSubmit={handleCreate}
        className="glass-card rounded-3xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end"
      >
        <div className="md:col-span-3">
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Task Title</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Unit 3 Exam Revision"
            className="w-full px-3.5 py-2.5 rounded-xl glass-input text-sm"
          />
        </div>
        <div className="md:col-span-3">
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Topic</label>
          <select
            value={topicId}
            disabled={allTopics.length === 0}
            onChange={(e) => setTopicId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl glass-input text-sm font-medium disabled:opacity-60"
          >
            {allTopics.length === 0 ? (
              <option value="">Add a topic first</option>
            ) : (
              allTopics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.subject_name} — {t.topic_name}
                </option>
              ))
            )}
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Type</label>
          <select
            value={taskType}
            onChange={(e) => setTaskType(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl glass-input text-sm font-medium"
          >
            <option>Assignment</option>
            <option>Exam</option>
            <option>Study</option>
            <option>Revision</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Deadline</label>
          <input
            type="date"
            required
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl glass-input text-sm tabular-nums"
          />
        </div>
        <div className="md:col-span-1">
          <label className="block text-xs font-bold text-slate-700 mb-1.5">Hours</label>
          <input
            type="number"
            step={0.5}
            min={0.5}
            max={20}
            value={estimatedHours}
            onChange={(e) => setEstimatedHours(e.target.value)}
            className="w-full px-2.5 py-2.5 rounded-xl glass-input text-sm tabular-nums"
          />
        </div>
        <div className="md:col-span-1">
          <button
            type="submit"
            disabled={saving || allTopics.length === 0}
            className="w-full inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-2xl glass-btn-primary text-sm font-bold disabled:opacity-50"
          >
            <Plus className="w-4 h-4" /> Add
          </button>
        </div>
      </form>

      {/* Filter Pills */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { id: 'all', label: `All (${tasks.length})` },
          { id: 'pending', label: `Pending (${tasks.filter((t) => t.status !== 'completed').length})` },
          { id: 'completed', label: `Completed (${tasks.filter((t) => t.status === 'completed').length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all border ${
              filter === item.id
                ? 'glass-btn-primary'
                : 'glass-btn-secondary text-slate-700'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Task Cards */}
      <div className="space-y-3">
        {filteredTasks.map((task) => {
          const left = daysUntil(task.deadline)
          const done = task.status === 'completed'
          return (
            <div
              key={task.id}
              className={`glass-card glass-card-hover rounded-3xl p-5 transition-all ${
                done ? 'opacity-80' : ''
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(task)}
                    aria-label={done ? 'Reopen task' : 'Complete task'}
                    className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all ${
                      done
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'border-2 border-slate-300 bg-white/70 text-transparent hover:border-emerald-500'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full glass-subcard text-slate-700">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: task.subject_color }} />
                        {task.subject_name}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700">
                        {task.task_type}
                      </span>
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md border ${difficultyBadge(task.difficulty)}`}>
                        {task.difficulty}
                      </span>
                    </div>
                    <h3 className={`text-base font-extrabold mt-1.5 ${done ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                      {task.title}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                      Topic: {task.topic_name} • Due{' '}
                      <span className={left <= 2 && !done ? 'font-bold text-rose-600' : 'font-semibold text-slate-800'}>
                        {formatDate(task.deadline)} ({left < 0 ? `${Math.abs(left)}d overdue` : left === 0 ? 'today' : `in ${left}d`})
                      </span>{' '}
                      • {task.completed_hours}/{task.estimated_hours}h completed
                    </p>
                  </div>
                </div>

                {/* Score Breakdown */}
                <div className="flex items-center gap-4 shrink-0">
                  <div className="hidden sm:grid grid-cols-4 gap-3 text-center glass-subcard px-3.5 py-2 rounded-2xl">
                    {[
                      { label: 'U 40%', value: Math.round(task.urgency_score) },
                      { label: 'D 25%', value: Math.round(task.difficulty_score) },
                      { label: 'I 20%', value: Math.round(task.importance_score) },
                      { label: 'R 15%', value: Math.round(task.revision_score) },
                    ].map((metric) => (
                      <div key={metric.label}>
                        <div className="text-[10px] font-bold text-slate-400">{metric.label}</div>
                        <div className="text-xs font-extrabold text-slate-800 tabular-nums">{metric.value}</div>
                      </div>
                    ))}
                  </div>
                  <div className="text-center">
                    <div className="text-[10px] uppercase tracking-wider font-bold text-slate-500 mb-0.5">
                      Priority
                    </div>
                    <span className={`inline-block text-sm font-extrabold tabular-nums px-3.5 py-1 rounded-full shadow-xs ${priorityBadge(task.priority)}`}>
                      {task.priority.toFixed(1)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(task.id)}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-white/70"
                    title="Delete task"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )
        })}
        {filteredTasks.length === 0 && (
          <div className="glass-card rounded-3xl p-12 text-center text-sm font-medium text-slate-500">
            No tasks match this filter yet.
          </div>
        )}
      </div>
    </div>
  )
}
