import { Bookmark, BookOpen, ExternalLink, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'

export default function LibraryPage({ onToast }) {
  const [tab, setTab] = useState('journal')
  const [entries, setEntries] = useState([])
  const [bookmarks, setBookmarks] = useState([])

  const [jTitle, setJTitle] = useState('')
  const [jContent, setJContent] = useState('')
  const [jMood, setJMood] = useState('Focused')
  const [jType, setJType] = useState('journal')

  const [bTitle, setBTitle] = useState('')
  const [bUrl, setBUrl] = useState('')
  const [bCat, setBCat] = useState('Article')
  const [bNotes, setBNotes] = useState('')

  const load = () => {
    api.getJournal().then(setEntries).catch(() => {})
    api.getBookmarks().then(setBookmarks).catch(() => {})
  }

  useEffect(() => {
    load()
  }, [])

  const addJournal = async (e) => {
    e.preventDefault()
    try {
      await api.createJournal({ title: jTitle, content: jContent, mood: jMood, entry_type: jType })
      setJTitle('')
      setJContent('')
      onToast('Saved to Study Journal!')
      load()
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  const addBookmark = async (e) => {
    e.preventDefault()
    try {
      await api.createBookmark({ title: bTitle, url: bUrl, category: bCat, notes: bNotes })
      setBTitle('')
      setBUrl('')
      setBNotes('')
      onToast('Bookmark saved to library!')
      load()
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="glass-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033] tracking-tight">Journal &amp; Knowledge Library</h1>
          <p className="text-sm text-slate-600 mt-1">
            Study session reflections, smart bookmarks, learning diary, and personal resource library.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setTab('journal')} className={`px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 ${tab === 'journal' ? 'glass-btn-primary' : 'glass-btn-secondary'}`}>
            <BookOpen className="w-3.5 h-3.5" /> Journal &amp; Reflections
          </button>
          <button type="button" onClick={() => setTab('bookmarks')} className={`px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 ${tab === 'bookmarks' ? 'glass-btn-primary' : 'glass-btn-secondary'}`}>
            <Bookmark className="w-3.5 h-3.5" /> Resource Library
          </button>
        </div>
      </div>

      {tab === 'journal' ? (
        <div className="space-y-4">
          <form onSubmit={addJournal} className="glass-card p-6 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input value={jTitle} onChange={(e) => setJTitle(e.target.value)} required placeholder="Entry title..." className="sm:col-span-2 px-3.5 py-2 glass-input text-sm" />
              <select value={jMood} onChange={(e) => setJMood(e.target.value)} className="px-3 py-2 glass-input text-xs font-semibold">
                <option>Focused</option>
                <option>Confident</option>
                <option>Tired</option>
                <option>Need Help</option>
              </select>
              <select value={jType} onChange={(e) => setJType(e.target.value)} className="px-3 py-2 glass-input text-xs font-semibold">
                <option value="journal">Diary Entry</option>
                <option value="reflection">Session Reflection</option>
              </select>
            </div>
            <textarea rows={3} value={jContent} onChange={(e) => setJContent(e.target.value)} required placeholder="What did you learn or find challenging today?" className="w-full px-3.5 py-2.5 glass-input text-sm" />
            <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2 glass-btn-primary text-xs font-bold">
              <Plus className="w-4 h-4" /> Save Entry
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {entries.map((entry) => (
              <div key={entry.id} className="glass-card p-5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-[#5145D8]">{entry.entry_type} • {entry.mood}</span>
                    <h3 className="text-sm font-extrabold text-[#172033]">{entry.title}</h3>
                  </div>
                  <button type="button" onClick={async () => { await api.deleteJournal(entry.id); load() }} className="p-1 text-slate-400 hover:text-[#DC5268]">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap">{entry.content}</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <form onSubmit={addBookmark} className="glass-card p-6 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-3">
              <label className="text-xs font-bold text-slate-700">Title</label>
              <input value={bTitle} onChange={(e) => setBTitle(e.target.value)} required placeholder="MIT OCW Linear Algebra" className="w-full mt-1 px-3 py-2 glass-input text-sm" />
            </div>
            <div className="md:col-span-4">
              <label className="text-xs font-bold text-slate-700">URL</label>
              <input value={bUrl} onChange={(e) => setBUrl(e.target.value)} placeholder="https://..." className="w-full mt-1 px-3 py-2 glass-input text-sm" />
            </div>
            <div className="md:col-span-2">
              <label className="text-xs font-bold text-slate-700">Category</label>
              <select value={bCat} onChange={(e) => setBCat(e.target.value)} className="w-full mt-1 px-2.5 py-2 glass-input text-xs font-semibold">
                <option>Article</option>
                <option>Video</option>
                <option>Docs</option>
                <option>Notes</option>
              </select>
            </div>
            <div className="md:col-span-3">
              <button type="submit" className="w-full py-2 glass-btn-primary text-xs font-bold inline-flex items-center justify-center gap-1.5">
                <Plus className="w-4 h-4" /> Save Resource
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {bookmarks.map((bm) => (
              <div key={bm.id} className="glass-card p-5 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-start justify-between">
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#2695F5]/12 text-[#2695F5]">{bm.category}</span>
                    <button type="button" onClick={async () => { await api.deleteBookmark(bm.id); load() }} className="text-slate-400 hover:text-[#DC5268]">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <h3 className="text-sm font-extrabold text-[#172033] mt-2">{bm.title}</h3>
                  {bm.notes && <p className="text-xs text-slate-500 mt-1">{bm.notes}</p>}
                </div>
                {bm.url && (
                  <a href={bm.url} target="_blank" rel="noreferrer" className="text-xs font-bold text-[#5145D8] inline-flex items-center gap-1 hover:underline">
                    Open Resource <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
