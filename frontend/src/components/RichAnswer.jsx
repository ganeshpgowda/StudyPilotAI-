import { Check, Code2, Copy, Volume2 } from 'lucide-react'
import { useState } from 'react'

function highlightLine(line) {
  const commentIdx = line.indexOf('//')
  let codePart = line
  let commentPart = ''
  if (commentIdx !== -1 && !line.slice(0, commentIdx).includes('http:')) {
    codePart = line.slice(0, commentIdx)
    commentPart = line.slice(commentIdx)
  }

  const tokenRegex =
    /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:class|extends|implements|void|public|private|protected|static|final|abstract|new|return|if|else|for|while|def|import|from|try|catch|except|const|let|var|function|int|double|boolean|String|System|out|println|print|Override|super|this)\b|\b\d+\b)/g

  const tokens = codePart.split(tokenRegex)
  return (
    <>
      {tokens.map((tok, i) => {
        if (!tok) return null
        if (tok.startsWith('"') || tok.startsWith("'")) {
          return (
            <span key={i} className="text-emerald-300">
              {tok}
            </span>
          )
        }
        if (
          /^(class|extends|implements|void|public|private|protected|static|final|abstract|new|return|if|else|for|while|def|import|from|try|catch|except|const|let|var|function|int|double|boolean|super|this)$/.test(
            tok,
          )
        ) {
          return (
            <span key={i} className="text-violet-300 font-medium">
              {tok}
            </span>
          )
        }
        if (/^(String|System|out|println|print|Override)$/.test(tok)) {
          return (
            <span key={i} className="text-sky-300">
              {tok}
            </span>
          )
        }
        if (/^\d+$/.test(tok)) {
          return (
            <span key={i} className="text-amber-300">
              {tok}
            </span>
          )
        }
        return <span key={i}>{tok}</span>
      })}
      {commentPart && <span className="text-slate-400 italic">{commentPart}</span>}
    </>
  )
}

function CodeBlock({ lang, code }) {
  const [copied, setCopied] = useState(false)
  const label = lang ? lang.charAt(0).toUpperCase() + lang.slice(1) : 'Code'

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="rounded-xl overflow-hidden bg-[#1a1b24] border border-slate-700/60 my-3 shadow-md">
      <div className="px-3.5 py-2 bg-[#232531] border-b border-white/10 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
          <Code2 className="w-3.5 h-3.5 text-slate-400" />
          {label}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-300 hover:text-white transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="p-3.5 text-[12px] leading-relaxed font-mono text-slate-100 overflow-x-auto">
        {code.split('\n').map((ln, idx) => (
          <div key={idx}>{highlightLine(ln)}</div>
        ))}
      </pre>
    </div>
  )
}

function renderInline(text) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g)
  return parts.map((p, i) => {
    if (!p) return null
    if (p.startsWith('`') && p.endsWith('`')) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 mx-0.5 rounded-md bg-slate-800/10 border border-slate-300/60 font-mono text-[11.5px] font-semibold text-[#312e81]"
        >
          {p.slice(1, -1)}
        </code>
      )
    }
    if (p.startsWith('**') && p.endsWith('**')) {
      return (
        <strong key={i} className="font-bold text-[#172033]">
          {renderInline(p.slice(2, -2))}
        </strong>
      )
    }
    if (p.startsWith('*') && p.endsWith('*') && p.length > 2) {
      return (
        <em key={i} className="italic text-slate-600">
          {p.slice(1, -1)}
        </em>
      )
    }
    return <span key={i}>{p}</span>
  })
}

function renderTextBlocks(content, keyPrefix) {
  const lines = content.split('\n')
  const blocks = []
  let i = 0

  while (i < lines.length) {
    const raw = lines[i]
    const ln = raw.trim()

    if (!ln) {
      i++
      continue
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(ln)) {
      blocks.push(<hr key={`${keyPrefix}-hr-${i}`} className="border-t border-white/60 my-3" />)
      i++
      continue
    }

    // Markdown table
    if (ln.startsWith('|') && i + 1 < lines.length && /^\|\s*[-:]+/.test(lines[i + 1].trim())) {
      const headers = ln.split('|').slice(1, -1).map((c) => c.trim())
      i += 2
      const rows = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(lines[i].trim().split('|').slice(1, -1).map((c) => c.trim()))
        i++
      }
      blocks.push(
        <div key={`${keyPrefix}-tbl-${i}`} className="overflow-x-auto my-2.5 rounded-xl glass-subcard">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/60 bg-[#5145D8]/10">
                {headers.map((h, hi) => (
                  <th key={hi} className="px-3 py-2 font-extrabold text-[#172033]">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/40">
              {rows.map((r, ri) => (
                <tr key={ri}>
                  {r.map((cell, ci) => (
                    <td key={ci} className="px-3 py-2 text-slate-700">
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      continue
    }

    // Headings (# .. ######)
    if (/^#{1,6}\s+/.test(ln)) {
      const level = ln.match(/^(#{1,6})/)[1].length
      const text = ln.replace(/^#{1,6}\s+/, '')
      blocks.push(
        <h4
          key={`${keyPrefix}-h-${i}`}
          className={`font-extrabold text-[#5145D8] pt-2.5 pb-0.5 ${
            level <= 2 ? 'text-[15px]' : level === 3 ? 'text-[14px]' : 'text-[13px]'
          }`}
        >
          {renderInline(text)}
        </h4>,
      )
      i++
      continue
    }

    // Numbered list item
    const numMatch = ln.match(/^(\d+)[\.)]\s+(.*)$/)
    if (numMatch) {
      blocks.push(
        <div key={`${keyPrefix}-num-${i}`} className="flex items-start gap-2.5 pl-1">
          <span className="w-5 h-5 rounded-full bg-[#5145D8]/14 text-[#5145D8] font-extrabold text-[10px] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
            {numMatch[1]}
          </span>
          <p className="flex-1">{renderInline(numMatch[2])}</p>
        </div>,
      )
      i++
      continue
    }

    // Bullet list item (supports indentation)
    const bulletMatch = raw.match(/^(\s*)[-*•]\s+(.*)$/)
    if (bulletMatch) {
      const indent = Math.min(2, Math.floor(bulletMatch[1].length / 2))
      blocks.push(
        <div
          key={`${keyPrefix}-b-${i}`}
          className="flex items-start gap-2"
          style={{ paddingLeft: `${indent * 16 + 4}px` }}
        >
          <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#5145D8] shrink-0" />
          <p className="flex-1">{renderInline(bulletMatch[2])}</p>
        </div>,
      )
      i++
      continue
    }

    blocks.push(
      <p key={`${keyPrefix}-p-${i}`} className="leading-relaxed">
        {renderInline(ln)}
      </p>,
    )
    i++
  }

  return blocks
}

export default function RichAnswer({ text, onSpeak }) {
  const [copiedAll, setCopiedAll] = useState(false)

  const segments = []
  const regex = /```(\w+)?\n([\s\S]*?)```/g
  let lastIndex = 0
  let match
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: text.slice(lastIndex, match.index) })
    }
    segments.push({ type: 'code', lang: match[1] || '', content: match[2].replace(/\n$/, '') })
    lastIndex = match.index + match[0].length
  }
  if (lastIndex < text.length) {
    segments.push({ type: 'text', content: text.slice(lastIndex) })
  }

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedAll(true)
      setTimeout(() => setCopiedAll(false), 1800)
    } catch {
      setCopiedAll(false)
    }
  }

  return (
    <div className="space-y-2 text-[13px] leading-relaxed text-[#172033]">
      {segments.map((seg, sIdx) =>
        seg.type === 'code' ? (
          <CodeBlock key={sIdx} lang={seg.lang} code={seg.content} />
        ) : (
          <div key={sIdx} className="space-y-1.5">
            {renderTextBlocks(seg.content, `s${sIdx}`)}
          </div>
        ),
      )}

      <div className="flex items-center gap-2 pt-2 text-slate-400">
        <button
          type="button"
          onClick={copyAll}
          title="Copy answer"
          className="p-1.5 rounded-lg hover:bg-white/70 hover:text-[#172033] transition-colors inline-flex items-center gap-1 text-[11px]"
        >
          {copiedAll ? <Check className="w-3.5 h-3.5 text-[#16A085]" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
        {onSpeak && (
          <button
            type="button"
            onClick={onSpeak}
            title="Read aloud"
            className="p-1.5 rounded-lg hover:bg-white/70 hover:text-[#5145D8] transition-colors"
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  )
}
