import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function CalendarPage() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [cursor, setCursor] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [selectedDay, setSelectedDay] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })

  useEffect(() => {
    api
      .getCalendarEvents()
      .then((res) => setEvents(res.events || []))
      .finally(() => setLoading(false))
  }, [])

  const monthCells = useMemo(() => {
    const year = cursor.getFullYear()
    const month = cursor.getMonth()
    const firstWeekday = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const cells = []
    for (let i = 0; i < firstWeekday; i++) cells.push(null)
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      cells.push({ day, dateStr })
    }
    return cells
  }, [cursor])

  const eventsByDate = useMemo(() => {
    const map = {}
    for (const ev of events) {
      map[ev.date] = map[ev.date] || []
      map[ev.date].push(ev)
    }
    return map
  }, [events])

  const todayStr = (() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })()

  const selectedEvents = eventsByDate[selectedDay] || []

  return (
    <div className="space-y-6">
      <div className="glass-card p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#172033] tracking-tight">Academic Calendar</h1>
          <p className="text-sm text-slate-600 mt-1">
            Unified view of your scheduled study sessions, assignment deadlines, and exams.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
            className="p-2 glass-btn-secondary"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-sm font-bold text-[#172033] min-w-[140px] text-center">
            {cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </span>
          <button
            type="button"
            onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
            className="p-2 glass-btn-secondary"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card p-5">
          <div className="grid grid-cols-7 gap-2 mb-2">
            {WEEKDAYS.map((w) => (
              <div key={w} className="text-[11px] font-bold uppercase tracking-wider text-slate-400 text-center py-1">
                {w}
              </div>
            ))}
          </div>
          {loading ? (
            <div className="py-16 text-center text-sm text-slate-500">Loading calendar events...</div>
          ) : (
            <div className="grid grid-cols-7 gap-2">
              {monthCells.map((cell, idx) => {
                if (!cell) return <div key={`empty-${idx}`} className="h-20 sm:h-24" />
                const dayEvents = eventsByDate[cell.dateStr] || []
                const isSelected = cell.dateStr === selectedDay
                const isToday = cell.dateStr === todayStr
                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => setSelectedDay(cell.dateStr)}
                    className={`h-20 sm:h-24 p-2 rounded-xl border text-left flex flex-col justify-between transition-all ${
                      isSelected
                        ? 'glass-nav-active'
                        : 'glass-subcard hover:bg-white/80 border-white/60'
                    }`}
                  >
                    <span
                      className={`text-xs font-bold tabular-nums w-6 h-6 rounded-full flex items-center justify-center ${
                        isToday ? 'bg-[#5145D8] text-white' : 'text-[#172033]'
                      }`}
                    >
                      {cell.day}
                    </span>
                    <div className="space-y-1 overflow-hidden">
                      {dayEvents.slice(0, 2).map((ev) => (
                        <div
                          key={ev.id}
                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded truncate text-white"
                          style={{ backgroundColor: ev.color || '#5145D8' }}
                        >
                          {ev.title}
                        </div>
                      ))}
                      {dayEvents.length > 2 && (
                        <div className="text-[10px] font-bold text-slate-500 pl-1">
                          +{dayEvents.length - 2} more
                        </div>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <CalendarIcon className="w-4 h-4 text-[#5145D8]" />
            <h2 className="text-base font-extrabold text-[#172033]">{selectedDay}</h2>
          </div>
          {selectedEvents.length === 0 ? (
            <div className="glass-subcard rounded-xl p-8 text-center text-xs text-slate-500">
              No sessions or deadlines on this date.
            </div>
          ) : (
            <div className="space-y-2.5">
              {selectedEvents.map((ev) => (
                <div key={ev.id} className="glass-subcard rounded-xl p-3.5 flex items-start gap-3">
                  <div
                    className="w-1.5 h-10 rounded-full shrink-0 mt-0.5"
                    style={{ backgroundColor: ev.color || '#5145D8' }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                      {ev.kind} • {ev.subject}
                    </div>
                    <div className="text-sm font-bold text-[#172033] mt-0.5">{ev.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {ev.time} {ev.duration ? `• ${ev.duration}h` : ''} • P {ev.priority}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
