import {
  Activity,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Brain,
  Briefcase,
  Calendar,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Compass,
  FileSearch,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Library,
  NotebookPen,
  Search,
  Settings,
  Sparkles,
  Wand2,
  Wrench,
} from 'lucide-react'
import { useMemo, useState } from 'react'

const GUIDE_SECTIONS = [
  {
    id: 'dashboard',
    group: 'WORKSPACE',
    title: 'Dashboard',
    icon: LayoutDashboard,
    purpose: 'Your daily command center showing live progress and urgent focus.',
    steps: [
      'Sign in (or click "Try Demo Student") to load your subjects, tasks, and timetable.',
      'Check the 4 KPI cards at the top: Completed Hours, Completion Rate, Scheduled (7 Days), and Study Streak.',
      'Mark any session under "Today\'s Study Sessions" as Done when finished.',
      'Review "Revision Alerts" and "Highest-Priority Deadlines" to decide what needs attention first.',
    ],
    output: 'Live summary of your study hours, streak, completion rate, today\'s schedule, and top-priority tasks ranked by formula.',
  },
  {
    id: 'planner',
    group: 'WORKSPACE',
    title: 'Adaptive Planner',
    icon: CalendarClock,
    purpose: 'Core innovation: builds and dynamically adjusts your study timetable.',
    steps: [
      'Set your Daily Study Cap (slider), Planning Window (5–14 days), and Preferred Start Time.',
      'Click "Generate Plan" to build a balanced timetable without exceeding your daily limit.',
      'After studying, click "Complete", rate your confidence (1–5), and save.',
      'If you miss a session, click "Missed / Shift" to trigger automatic adaptive rescheduling.',
    ],
    output: 'A conflict-free multi-day timetable with capacity bars per day, automatic priority recalculation, and an explanation banner showing what changed and why.',
  },
  {
    id: 'planner-tools',
    group: 'WORKSPACE',
    title: 'Planner Tools',
    icon: Wrench,
    purpose: 'Extra planning helpers for briefings, flexibility, conflicts, and search.',
    steps: [
      'Read the Automatic Daily Briefing card to see today\'s top focus immediately.',
      'Check your Schedule Flexibility Score (%) and Deadline Conflict Detector for overlapping due dates.',
      'Use "Smart Task Breakdown" to split any large assignment into smaller timed steps.',
      'Search across all subjects, topics, tasks, bookmarks, journal notes, and PDFs using Personal Academic Search.',
    ],
    output: 'Daily briefing summary, spare capacity percentage, conflict warnings, timed subtask breakdown, and unified search results.',
  },
  {
    id: 'subjects',
    group: 'WORKSPACE',
    title: 'Subjects & Topics',
    icon: BookOpen,
    purpose: 'Organize your syllabus with difficulty, estimated hours, and confidence.',
    steps: [
      'Enter a Subject Name, short description, and pick an accent color, then click "Add Subject".',
      'Click "+ Topic" on any subject card and enter topic name, difficulty (Low/Medium/High), estimated hours, and importance (1–5).',
      'Click the flag icon on any topic to toggle "Needs Revision" when you feel weak on it.',
    ],
    output: 'Structured subject-and-topic hierarchy stored in SQLite that feeds priority scoring, quizzes, and timetable generation.',
  },
  {
    id: 'smartnotes',
    group: 'WORKSPACE',
    title: 'SmartNotes',
    icon: NotebookPen,
    purpose: 'Create and manage Short, Complete, and Summary study notes.',
    steps: [
      'Select one of the 3 note modes: Short Notes, Complete Notes, or Summary Notes.',
      'Enter a topic name, optionally choose a subject, and optionally paste lecture/textbook text.',
      'Click "Create ... Notes" to generate and save the note automatically.',
      'Filter saved notes by type, click Copy / Read Aloud, or download any note as a formatted PDF file.',
    ],
    output: 'Formatted, saved study notes with inline code pills, syntax-highlighted code blocks, quick memory cues, and downloadable PDF files.',
  },
  {
    id: 'tasks',
    group: 'WORKSPACE',
    title: 'Tasks & Deadlines',
    icon: CheckSquare,
    purpose: 'Manage assignments, exams, study blocks, and revision deadlines.',
    steps: [
      'Enter a Task Title, link it to a Topic, choose Type (Assignment/Exam/Study/Revision), Deadline, and Hours.',
      'Click "Add" — StudyPilot automatically computes its priority score.',
      'Inspect the U (40%), D (25%), I (20%), and R (15%) breakdown on every task card.',
      'Filter by All / Pending / Completed and toggle the check circle when done.',
    ],
    output: 'A priority-ranked task list based on urgency, difficulty, importance, and revision need that drives your Adaptive Planner schedule.',
  },
  {
    id: 'calendar',
    group: 'WORKSPACE',
    title: 'Academic Calendar',
    icon: Calendar,
    purpose: 'Unified month view combining study sessions, assignments, and exams.',
    steps: [
      'Navigate months using the Previous (<) and Next (>) buttons.',
      'Click any date cell in the grid to inspect all events scheduled for that day.',
      'Check color-coded pills to quickly spot exams (red) vs regular sessions.',
    ],
    output: 'Interactive monthly calendar with a detailed day-agenda panel showing times, durations, subjects, and priorities.',
  },
  {
    id: 'assistant',
    group: 'AI INTELLIGENCE',
    title: 'AI Chatbot (Voice)',
    icon: Sparkles,
    purpose: 'Voice-enabled planning chatbot connected to your live schedule.',
    steps: [
      'Click a quick prompt chip (e.g., "What should I study today?"), type a question, or tap the Voice mic button to speak.',
      'Toggle "Voice Replies ON/OFF" in the top-right to hear answers read aloud.',
      'All conversation turns are saved automatically; clear them anytime from Settings.',
    ],
    output: 'Instant, schedule-aware text and spoken guidance citing your real pending tasks, upcoming sessions, and revision priorities.',
  },
  {
    id: 'professor',
    group: 'AI INTELLIGENCE',
    title: 'AI Professor',
    icon: GraduationCap,
    purpose: 'Dedicated teaching agent from Beginner to Advanced with doubt-clearing and debugging.',
    steps: [
      'Enter any topic (or pick a quick chip like "Inheritance in Java") and click "Teach Me".',
      'Switch levels (Beginner / Intermediate / Advanced), teaching mode (Story, Visual, Exam, Code-First), and pace.',
      'Answer the Adaptive Checkpoint Question — getting it right advances you; missing it slows the pace and explains why.',
      'Use the "Ask Anything Chatbot" on the right (with Auto/Gemini/Local selector) for ChatGPT-style answers and misconception detection.',
      'Paste buggy code into the Code Playground & Debugger to get targeted fix hints.',
    ],
    output: 'Progressive lessons with analogies, SVG diagrams, revision notes, rich syntax-highlighted code blocks, misconception corrections, and adaptive level promotion.',
  },
  {
    id: 'studio',
    group: 'AI INTELLIGENCE',
    title: 'Learning Studio',
    icon: Wand2,
    purpose: 'Visual and active-learning utilities for deeper understanding.',
    steps: [
      'Concept Simplifier: Enter a topic and pick Beginner, Intermediate, or Advanced for analogies & takeaways.',
      'Mind Map & Diagram: Generate an interactive SVG mind map (toggle Visual Mode ON/OFF).',
      'Code Assistant: Paste Python/Java/JS/C code to get line-by-line explanations.',
      'Mode Converter: Paste notes and convert them into Summary, Flashcards, Quiz, or Audio-friendly script.',
    ],
    output: 'Simplified explanations, visual SVG mind maps, line-by-line code annotations, active-recall cards, quizzes, and playable audio lessons.',
  },
  {
    id: 'intelligence',
    group: 'AI INTELLIGENCE',
    title: 'Intelligence Hub',
    icon: Activity,
    purpose: 'Goal decomposition, workload simulation, risk alerts, and prerequisites.',
    steps: [
      'Academic Goal Decomposer: Enter a long-term goal and target days; click "Preview Steps" or "Add All as Tasks".',
      'Study Load Simulator: Drag daily hours and horizon sliders to test overload before committing.',
      'Review Learning Velocity, Revision Memory %, Academic Risk Alerts, and Prerequisite links.',
    ],
    output: 'Auto-generated milestone tasks, real-time overload/flexibility simulation, risk severity badges, and topic dependency chains.',
  },
  {
    id: 'syllabus',
    group: 'AI INTELLIGENCE',
    title: 'Syllabus Analyzer',
    icon: FileSearch,
    purpose: 'Extract topics directly from PDF/TXT syllabi using PyMuPDF.',
    steps: [
      'Upload a PDF/TXT syllabus file (or paste module outlines directly).',
      'Choose a Target Subject and click "Analyze Syllabus".',
      'Uncheck any topics you do not want, then click "Import Selected Topics".',
    ],
    output: 'Parsed document record with extracted candidate topics (difficulty + estimated hours) imported straight into your chosen Subject.',
  },
  {
    id: 'knowledge',
    group: 'AI INTELLIGENCE',
    title: 'Knowledge Gaps',
    icon: Brain,
    purpose: 'Evidence-based mastery tracker separating self-confidence from quiz accuracy.',
    steps: [
      'Review your topic cards sorted by status: Gap (red), Developing (amber), and Strong (green).',
      'Read the evidence source line ("Quiz evidence" vs "Self-reported confidence").',
      'Click "Take Quiz →" on any gap topic to verify real understanding.',
    ],
    output: 'Accurate gap report distinguishing real assessment performance from self-reported confidence, with recommended next actions.',
  },
  {
    id: 'revision',
    group: 'AI INTELLIGENCE',
    title: 'Revision Centre',
    icon: Layers,
    purpose: 'Active-recall flashcards powered by spaced-repetition scheduling.',
    steps: [
      'Create a new card with a prompt, answer, and linked topic (or study pre-seeded demo cards).',
      'Tap any card to flip and reveal the answer.',
      'Rate recall honestly: Again, Hard, Good, or Easy.',
    ],
    output: 'Automatically updated review intervals and next-review dates so difficult cards appear sooner and mastered cards space out.',
  },
  {
    id: 'analytics',
    group: 'INSIGHTS',
    title: 'Learning Analytics',
    icon: BarChart3,
    purpose: 'Weekly progress report with interactive charts and revision insights.',
    steps: [
      'Inspect the 4 summary cards: Total Studied, Session Completion %, Tasks Completed, and Active Streak.',
      'Compare Daily Study Hours (completed vs planned) and Hours by Subject bar charts.',
      'Review Subject Progress cards and Personalized Revision Recommendations below.',
    ],
    output: 'Visual weekly analytics charts, per-subject completion percentages, and prioritized revision advice.',
  },
  {
    id: 'library',
    group: 'INSIGHTS',
    title: 'Journal & Library',
    icon: Library,
    purpose: 'Study diary, session reflections, and organized resource bookmarks.',
    steps: [
      'Switch between "Journal & Reflections" and "Resource Library".',
      'Log diary entries or session reflections with mood tags (Focused, Confident, Tired, Need Help).',
      'Save useful articles, videos, docs, or note links categorized by type.',
    ],
    output: 'Persistent learning diary and searchable personal resource library integrated with Academic Search.',
  },
  {
    id: 'achievements',
    group: 'INSIGHTS',
    title: 'Achievements',
    icon: Award,
    purpose: 'Milestone badges and Study XP calculated from your real progress.',
    steps: [
      'Complete study sessions, tasks, quizzes, and syllabus uploads to advance milestone progress bars.',
      'Check total Unlocked badges and accumulated Study XP at the top.',
    ],
    output: 'Real-time milestone progress tracker and earned badge gallery reflecting actual workspace activity.',
  },
  {
    id: 'portfolio',
    group: 'INSIGHTS',
    title: 'Academic Portfolio',
    icon: Briefcase,
    purpose: 'Showcase completed projects, skills, certificates, and milestones.',
    steps: [
      'Enter a title, choose type (Project / Skill / Certificate / Milestone), add comma-separated skills, and a short outcome summary.',
      'Click "Add to Portfolio" to save it to your showcase grid.',
    ],
    output: 'Clean, organized academic portfolio cards with skill chips and completion dates.',
  },
  {
    id: 'settings',
    group: 'PREFERENCES',
    title: 'Settings and Profile',
    icon: Settings,
    purpose: 'Customize your account, daily study cap, accessibility, and learning style.',
    steps: [
      'Update your name, Default Daily Study Limit slider, and Preferred Start Time, then click "Save Preferences".',
      'Use Accessibility Controls to resize UI text (S / Normal / Large / XL).',
      'Choose your Preferred Explanation Style and toggle Night Mode from the top header Moon/Sun icon.',
      'Clear AI Chatbot history or open FastAPI Swagger docs (/docs) from Workspace Actions.',
    ],
    output: 'Persisted profile preferences, updated planner defaults, customized text scaling, and instant Light/Night 3D Liquid Glass theme.',
  },
]

const GROUPS = ['ALL', 'WORKSPACE', 'AI INTELLIGENCE', 'INSIGHTS', 'PREFERENCES']

export default function GuidePage({ onNavigate }) {
  const [group, setGroup] = useState('ALL')
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return GUIDE_SECTIONS.filter((s) => {
      const matchGroup = group === 'ALL' || s.group === group
      const matchQuery =
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.purpose.toLowerCase().includes(q) ||
        s.output.toLowerCase().includes(q)
      return matchGroup && matchQuery
    })
  }, [group, query])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card p-6 space-y-3">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#5145D8] bg-[#5145D8]/10 px-2.5 py-1 rounded-full">
          <Compass className="w-3.5 h-3.5" />
          Step-by-Step User Guide
        </div>
        <h1 className="text-2xl font-extrabold text-[#172033] tracking-tight">
          How to Use StudyPilot AI
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          A complete guide to every section — exact step-by-step instructions, what output each module produces, and one-click links to jump right in.
        </p>

        {/* Recommended Learning Cycle */}
        <div className="pt-2 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            '1. Add / Upload Syllabus',
            '2. Set Deadlines & Cap',
            '3. Generate Adaptive Plan',
            '4. Learn (Professor / Notes)',
            '5. Take Quiz & Flashcards',
            '6. Review Gaps & Adapt',
          ].map((step) => (
            <div key={step} className="glass-subcard rounded-xl px-3 py-2 text-[11px] font-bold text-[#172033] text-center">
              {step}
            </div>
          ))}
        </div>
      </div>

      {/* Filters & Search */}
      <div className="glass-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {GROUPS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroup(g)}
              className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold transition-all ${
                group === g ? 'glass-btn-primary' : 'glass-btn-secondary'
              }`}
            >
              {g === 'ALL' ? `All (${GUIDE_SECTIONS.length})` : g}
            </button>
          ))}
        </div>
        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search any section or output..."
            className="w-full pl-9 pr-3 py-2 glass-input text-xs"
          />
        </div>
      </div>

      {/* Section Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {filtered.map((item) => {
          const Icon = item.icon
          return (
            <div key={item.id} className="glass-card glass-card-hover p-6 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl glass-btn-primary flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#5145D8]">
                        {item.group}
                      </span>
                      <h2 className="text-base font-extrabold text-[#172033] leading-tight">
                        {item.title}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">{item.purpose}</p>
                    </div>
                  </div>
                </div>

                {/* Step-by-Step */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    How to Use (Step by Step)
                  </div>
                  <ol className="space-y-1.5">
                    {item.steps.map((s, idx) => (
                      <li key={idx} className="text-xs text-slate-700 flex items-start gap-2 leading-relaxed">
                        <span className="w-5 h-5 rounded-full bg-[#5145D8]/12 text-[#5145D8] font-extrabold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Expected Output */}
                <div className="rounded-xl bg-[#16A085]/10 border border-[#16A085]/25 p-3.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#16A085] flex items-center gap-1 mb-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Expected Output
                  </div>
                  <p className="text-xs text-[#172033] font-medium leading-relaxed">{item.output}</p>
                </div>
              </div>

              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 glass-btn-primary text-xs font-bold"
                >
                  Open {item.title}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
