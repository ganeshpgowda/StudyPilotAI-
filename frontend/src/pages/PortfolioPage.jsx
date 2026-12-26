import { Briefcase, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '../lib/api'

export default function PortfolioPage({ onToast }) {
  const [items, setItems] = useState([])
  const [title, setTitle] = useState('')
  const [itemType, setItemType] = useState('Project')
  const [skills, setSkills] = useState('')
  const [description, setDescription] = useState('')

  const load = () => api.getPortfolio().then(setItems).catch(() => {})
  useEffect(() => {
    load()
  }, [])

  const handleAdd = async (e) => {
    e.preventDefault()
    try {
      await api.createPortfolio({ title, item_type: itemType, skills, description })
      setTitle('')
      setSkills('')
      setDescription('')
      onToast('Added to Academic Portfolio!')
      load()
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  return (
    <div className="space-y-6">
      <div className="glass-card p-6">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#5145D8] bg-[#5145D8]/10 px-2.5 py-1 rounded-full mb-2">
          <Briefcase className="w-3 h-3" /> AI Powered
        </div>
        <h1 className="text-2xl font-extrabold text-[#172033] tracking-tight">Academic Portfolio</h1>
        <p className="text-sm text-slate-600 mt-1">
          Collect completed projects, skills, certificates, and academic milestones in one polished showcase.
        </p>
      </div>

      <form onSubmit={handleAdd} className="glass-card p-6 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Project or milestone title..." className="px-3.5 py-2 glass-input text-sm" />
          <select value={itemType} onChange={(e) => setItemType(e.target.value)} className="px-3 py-2 glass-input text-xs font-semibold">
            <option>Project</option>
            <option>Skill</option>
            <option>Certificate</option>
            <option>Milestone</option>
          </select>
          <input value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="Skills (e.g., Java, SQL, FastAPI)" className="px-3.5 py-2 glass-input text-sm" />
        </div>
        <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short outcome or impact summary..." className="w-full px-3.5 py-2 glass-input text-sm" />
        <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2 glass-btn-primary text-xs font-bold">
          <Plus className="w-4 h-4" /> Add to Portfolio
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => (
          <div key={item.id} className="glass-card glass-card-hover p-5 space-y-2.5">
            <div className="flex items-start justify-between">
              <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#5145D8]/12 text-[#5145D8]">
                {item.item_type}
              </span>
              <button type="button" onClick={async () => { await api.deletePortfolio(item.id); load() }} className="text-slate-400 hover:text-[#DC5268]">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <h3 className="text-base font-extrabold text-[#172033]">{item.title}</h3>
            {item.description && <p className="text-xs text-slate-600">{item.description}</p>}
            {item.skills && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {item.skills.split(',').map((s) => s.trim()).filter(Boolean).map((skill) => (
                  <span key={skill} className="glass-subcard px-2 py-0.5 rounded-full text-[10px] font-bold text-[#16A085]">
                    {skill}
                  </span>
                ))}
              </div>
            )}
            <div className="text-[11px] text-slate-400 pt-1">{item.completed_date}</div>
          </div>
        ))}
        {items.length === 0 && (
          <div className="md:col-span-3 glass-card p-12 text-center text-sm text-slate-500">
            No portfolio items yet — add your first project or skill above!
          </div>
        )}
      </div>
    </div>
  )
}
