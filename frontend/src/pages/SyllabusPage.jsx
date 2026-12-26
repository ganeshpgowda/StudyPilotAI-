import { Check, FileSearch, FileUp, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'

export default function SyllabusPage({ subjects, onRefresh, onToast }) {
  const [docs, setDocs] = useState([])
  const [file, setFile] = useState(null)
  const [pastedText, setPastedText] = useState('')
  const [targetSubjectId, setTargetSubjectId] = useState(subjects[0]?.id ? String(subjects[0].id) : '')
  const [uploading, setUploading] = useState(false)
  const [selectedMap, setSelectedMap] = useState({})

  useEffect(() => {
    api.getSyllabi().then(setDocs).catch(() => {})
  }, [])

  useEffect(() => {
    if (!targetSubjectId && subjects[0]?.id) {
      setTargetSubjectId(String(subjects[0].id))
    }
  }, [subjects, targetSubjectId])

  const handleAnalyze = async (e) => {
    e.preventDefault()
    if (!file && !pastedText.trim()) {
      onToast('Upload a PDF/TXT syllabus or paste syllabus text.', 'error')
      return
    }
    setUploading(true)
    try {
      const formData = new FormData()
      if (file) formData.append('file', file)
      if (pastedText.trim()) formData.append('pasted_text', pastedText.trim())
      if (targetSubjectId) formData.append('subject_id', targetSubjectId)
      const created = await api.uploadSyllabus(formData)
      setDocs((prev) => [created, ...prev])
      setFile(null)
      setPastedText('')
      const initSel = {}
      ;(created.extracted_topics || []).forEach((t) => {
        initSel[t.name] = true
      })
      setSelectedMap((prev) => ({ ...prev, [created.id]: initSel }))
      onToast(`Extracted ${created.extracted_topics?.length || 0} candidate topic(s)!`)
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setUploading(false)
    }
  }

  const handleImport = async (doc) => {
    if (!targetSubjectId) {
      onToast('Please choose a target subject first.', 'error')
      return
    }
    const sel = selectedMap[doc.id] || {}
    const topicsToImport = (doc.extracted_topics || [])
      .map((t) => t.name)
      .filter((name) => sel[name] !== false)
    if (topicsToImport.length === 0) {
      onToast('Select at least one topic to import.', 'error')
      return
    }
    try {
      const res = await api.importSyllabusTopics(doc.id, {
        subject_id: Number(targetSubjectId),
        topics: topicsToImport,
      })
      onToast(`Imported ${res.imported_count} topic(s) into ${res.subject_name}!`)
      const refreshed = await api.getSyllabi()
      setDocs(refreshed)
      await onRefresh()
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="glass-card p-6">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#5145D8] bg-[#5145D8]/10 px-2.5 py-1 rounded-full mb-2">
          <Sparkles className="w-3 h-3" />
          PyMuPDF Document Extraction
        </div>
        <h1 className="text-2xl font-extrabold text-[#172033] tracking-tight">Syllabus Analyzer</h1>
        <p className="text-sm text-slate-600 mt-1">
          Upload a PDF or TXT syllabus (or paste module outlines) to automatically extract topics and import them into your workspace.
        </p>
      </div>

      <form onSubmit={handleAnalyze} className="glass-card p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Upload Syllabus File (PDF or TXT)
            </label>
            <label className="flex flex-col items-center justify-center h-32 rounded-xl border-2 border-dashed border-[#5145D8]/30 glass-subcard hover:border-[#5145D8] transition-colors cursor-pointer">
              <FileUp className="w-6 h-6 text-[#5145D8] mb-1.5" />
              <span className="text-xs font-semibold text-[#172033]">
                {file ? file.name : 'Click to choose PDF or TXT'}
              </span>
              <input
                type="file"
                accept=".pdf,.txt,.md"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Or Paste Syllabus Outline
            </label>
            <textarea
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              rows={5}
              placeholder={'Unit 1: Process Management & Scheduling\nUnit 2: Deadlocks & Synchronization\nUnit 3: Virtual Memory & Paging'}
              className="w-full px-3.5 py-2.5 text-sm glass-input resize-none"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2.5">
            <label className="text-xs font-bold text-slate-600">Target Subject:</label>
            <select
              value={targetSubjectId}
              onChange={(e) => setTargetSubjectId(e.target.value)}
              className="px-3 py-2 text-xs font-semibold glass-input"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.subject_name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={uploading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 glass-btn-primary text-sm font-bold disabled:opacity-60"
          >
            <FileSearch className="w-4 h-4" />
            {uploading ? 'Extracting Topics...' : 'Analyze Syllabus'}
          </button>
        </div>
      </form>

      {/* Extracted Documents */}
      <div className="space-y-4">
        {docs.map((doc) => {
          const sel = selectedMap[doc.id] || {}
          return (
            <div key={doc.id} className="glass-card p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-base font-extrabold text-[#172033]">{doc.filename}</h3>
                  <p className="text-xs text-slate-500">
                    {doc.page_count} page(s) • {doc.extracted_topics?.length || 0} candidate topic(s) • Status:{' '}
                    <span className="font-bold text-[#16A085] uppercase">{doc.status}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleImport(doc)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 glass-btn-teal text-xs font-bold"
                >
                  <Check className="w-3.5 h-3.5" />
                  Import Selected Topics
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {(doc.extracted_topics || []).map((t) => {
                  const checked = sel[t.name] !== false
                  return (
                    <label
                      key={t.name}
                      className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition-all ${
                        checked ? 'glass-nav-active' : 'glass-subcard opacity-75'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedMap((prev) => ({
                            ...prev,
                            [doc.id]: { ...(prev[doc.id] || {}), [t.name]: !checked },
                          }))
                        }
                        className="mt-0.5 accent-[#5145D8]"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#172033]">{t.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {t.difficulty} • ~{t.estimated_hours}h
                        </div>
                      </div>
                    </label>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
