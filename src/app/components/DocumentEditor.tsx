import { useEffect, useMemo, useRef, useState, type MouseEvent, type UIEvent } from 'react'
import { Check, Pencil } from 'lucide-react'
import { lookupDictionary } from '../../lib/dictionary'
import { countWords } from '../../lib/document'
import type { GlossaryEntry, Project } from '../../lib/types'
import { fieldStyle } from '../styles'
import WordPopover from './WordPopover'

interface DocumentEditorProps {
  project: Project
  glossary: GlossaryEntry[]
  highlightTerms: boolean
  lookupOnSelect: boolean
  uapiKey?: string
  onChange: (patch: Partial<Pick<Project, 'source' | 'translation'>>) => void
  onLookup: (term: string) => void
  onAddGlossary: (source: string, target: string) => void
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const docText = 'w-full px-3.5 py-3 text-sm leading-[1.85] whitespace-pre-wrap break-words'

/**
 * 逐行镜像：原文与译文按换行符配对。
 * 已写译文的行用完全相同的文字做透明占位（保证折行高度与 textarea 一致），
 * 未写的行渲染灰斜体原文，于是黑字一行行推进时下一行灰字仍在。
 */
function ghostLines(source: string, translation: string) {
  const sourceLines = source.split('\n')
  const translationLines = translation.split('\n')
  const total = Math.max(sourceLines.length, translationLines.length)
  return Array.from({ length: total }, (_, index) => {
    const written = translationLines[index] ?? ''
    return {
      spacer: written.trim() ? written : '',
      hint: sourceLines[index] ?? '',
    }
  })
}

/** 一个项目 = 一份原文文档 + 一份人工译文文档；整篇编辑，不再切句。 */
export default function DocumentEditor({
  project,
  glossary,
  highlightTerms,
  lookupOnSelect,
  uapiKey,
  onChange,
  onLookup,
  onAddGlossary,
}: DocumentEditorProps) {
  const [editingSource, setEditingSource] = useState(false)
  const [popover, setPopover] = useState<{ term: string; rect: DOMRect } | null>(null)
  const ghost = useRef<HTMLDivElement>(null)

  const termMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const item of glossary) {
      const key = item.source.trim()
      if (key && item.target.trim() && !map.has(key.toLowerCase())) map.set(key.toLowerCase(), item.target.trim())
    }
    return map
  }, [glossary])

  const highlightRe = useMemo(() => {
    if (!highlightTerms || termMap.size === 0) return null
    const sources = Array.from(new Set(glossary.map(item => item.source.trim()).filter(Boolean)))
      .sort((a, b) => b.length - a.length)
      .slice(0, 30)
    if (!sources.length) return null
    return new RegExp(`(${sources.map(escapeRegExp).join('|')})`, 'gi')
  }, [glossary, highlightTerms, termMap.size])

  function renderSource(text: string) {
    if (!highlightRe) return text
    return text.split(highlightRe).map((part, index) => {
      const target = termMap.get(part.toLowerCase())
      return target ? (
        <mark key={index} title={`术语固定译法：${target}`} className="rounded bg-amber-100/90 px-0.5 text-[#3d2f00] decoration-amber-500 underline decoration-dotted underline-offset-4">
          {part}
        </mark>
      ) : <span key={index}>{part}</span>
    })
  }

  function handleSelection(event: MouseEvent<HTMLDivElement>, manual = false) {
    if (!manual && !lookupOnSelect) return
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed) return
    const raw = selection.toString().trim()
    if (!raw || raw.length > 80 || /[\r\n]/.test(raw)) return
    if (!event.currentTarget.contains(selection.anchorNode)) return
    const rect = selection.getRangeAt(0).getBoundingClientRect()
    if (!rect.width && !rect.height) return
    setPopover({ term: raw, rect })
    // 划词只弹快捷浮层，不改动右侧查词面板；详查由浮层内按钮显式触发。
  }

  /** 灰字原文占位层跟随译文框滚动，保持左右视觉对齐。 */
  function syncGhostScroll(event: UIEvent<HTMLTextAreaElement>) {
    if (ghost.current) ghost.current.style.transform = `translateY(${-event.currentTarget.scrollTop}px)`
  }

  useEffect(() => { setEditingSource(false); setPopover(null) }, [project.id])

  return (
    <div className="liquid-stagger cynthia-section-in flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white bg-white/50 px-3.5 py-2 text-xs font-semibold text-[#4d5c78]">
        <span>原文 {countWords(project.source)} 字 · 译文 {countWords(project.translation)} 字</span>
      </div>

      <div className="grid min-h-0 flex-1 gap-3 md:grid-cols-2">
        <section className="flex min-h-0 min-w-0 flex-col gap-2">
          <h2 className="text-[11px] font-bold text-[#5d6a83]">原文</h2>
          {editingSource ? (
            <textarea
              value={project.source}
              onChange={event => onChange({ source: event.target.value })}
              placeholder="输入或粘贴整篇原文…"
              aria-label="整篇原文"
              spellCheck={false}
              style={{ caretColor: '#4f46e5' }}
              className={`${fieldStyle} ${docText} min-h-0 flex-1 resize-none overflow-y-auto outline-none`}
            />
          ) : (
            <div
              lang="en"
              onMouseUp={event => handleSelection(event)}
              onDoubleClick={event => handleSelection(event, true)}
              className={`${fieldStyle} ${docText} min-h-0 flex-1 cursor-text overflow-y-auto select-text`}
            >
              {project.source ? renderSource(project.source) : <span className="text-[#8a96ae]">空白文档，点下方编辑按钮输入内容</span>}
            </div>
          )}
          <button
            type="button"
            onClick={() => { setEditingSource(value => !value); setPopover(null) }}
            aria-pressed={editingSource}
            aria-label={editingSource ? '完成编辑原文' : '编辑原文'}
            title={editingSource ? '完成编辑原文' : '编辑原文'}
            className="liquid-sheen liquid-press grid size-8 shrink-0 place-items-center self-start rounded-full border border-white/95 bg-white/70 text-[#505da3] shadow-[inset_0_1px_1px_#fff,0_2px_8px_#3a4b7910] hover:bg-white"
          >
            {editingSource ? <Check aria-hidden="true" size={14} /> : <Pencil aria-hidden="true" size={14} />}
          </button>
        </section>

        <section className="flex min-h-0 min-w-0 flex-col gap-2">
          <h2 className="text-[11px] font-bold text-[#5d6a83]">人工译文</h2>
          <div className={`${fieldStyle} relative min-h-0 flex-1 overflow-hidden`}>
            {/* 逐行镜像层：已译行透明占位，未译行保留灰字原文；不使用 textarea 原生 placeholder 以免叠字。 */}
            <div
              aria-hidden="true"
              data-ghost-placeholder=""
              className={`${docText} ghost-mirror pointer-events-none absolute inset-0 font-normal`}
            >
              <div ref={ghost} className="will-change-transform">
                {ghostLines(project.source, project.translation).map((line, index) => line.spacer ? (
                  <div key={index} className="ghost-line ghost-spacer text-transparent">{line.spacer}</div>
                ) : (
                  <div key={index} className="ghost-line ghost-hint text-[#98a6c1] italic">{line.hint || '\u200b'}</div>
                ))}
              </div>
            </div>
            <textarea
              value={project.translation}
              onChange={event => onChange({ translation: event.target.value })}
              onScroll={syncGhostScroll}
              aria-label="整篇人工译文"
              spellCheck={false}
              style={{ caretColor: '#4f46e5', scrollbarGutter: 'stable' }}
              className={`${docText} absolute inset-0 h-full resize-none overflow-y-auto bg-transparent font-normal outline-none`}
            />
          </div>
        </section>
      </div>

      {popover && (
        <WordPopover
          term={popover.term}
          anchor={popover.rect}
          matches={lookupDictionary(popover.term, 3)}
          glossary={glossary}
          apiKey={uapiKey}
          onClose={() => setPopover(null)}
          onAddGlossary={onAddGlossary}
          onOpenDetail={onLookup}
        />
      )}
    </div>
  )
}
