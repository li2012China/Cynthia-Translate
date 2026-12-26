import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { Loader2, Sparkles } from 'lucide-react'
import { lookupDictionary } from '../../lib/dictionary'
import { countWords } from '../../lib/document'
import { splitUnits, joinUnits, type TimedMeta } from '../../lib/timed'
import type { GlossaryEntry, Project } from '../../lib/types'
import { fieldStyle } from '../styles'
import ReferencePopover from './ReferencePopover'
import WordPopover from './WordPopover'

interface SubtitleEditorProps {
  project: Project
  glossary: GlossaryEntry[]
  highlightTerms: boolean
  lookupOnSelect: boolean
  uapiKey?: string
  unitBusy: number | null
  showReference: boolean
  onChange: (patch: Partial<Pick<Project, 'source' | 'translation'>>) => void
  onLookup: (term: string) => void
  onAddGlossary: (source: string, target: string) => void
  onUnitReference: (index: number) => void
  onApplyUnitReference: (index: number) => void
  onClearUnitReference: (index: number) => void
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function UnitInput({ value, hint, onChange }: {
  value: string
  hint: string
  onChange: (value: string) => void
}) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.max(44, el.scrollHeight)}px`
  }, [value, hint])
  return (
    <textarea
      ref={ref}
      value={value}
      onChange={event => onChange(event.target.value)}
      placeholder={hint || ' '}
      aria-label="单句人工译文"
      spellCheck={false}
      className={`${fieldStyle} unit-input w-full resize-none overflow-hidden px-3 py-2 text-sm leading-[1.7] outline-none`}
    />
  )
}

function timeLabel(prefix: string): string {
  const lines = prefix.split('\n')
  const time = lines.find(line => /\d{2}:\d{2}/.test(line))
  return (time ?? lines[0] ?? '').trim()
}

/** SRT/ASS/VTT/LRC：以单句/单条歌词为编辑单位，保留时间轴并在导出时还原同格式。 */
export default function SubtitleEditor({
  project,
  glossary,
  highlightTerms,
  lookupOnSelect,
  uapiKey,
  unitBusy,
  showReference,
  onChange,
  onLookup,
  onAddGlossary,
  onUnitReference,
  onApplyUnitReference,
  onClearUnitReference,
}: SubtitleEditorProps) {
  const meta = project.timed as TimedMeta
  const [popover, setPopover] = useState<{ term: string; rect: DOMRect } | null>(null)
  const [refPop, setRefPop] = useState<{ index: number; anchor: DOMRect } | null>(null)

  const sources = useMemo(() => splitUnits(project.source, meta), [project.source, meta])
  const translations = useMemo(() => splitUnits(project.translation, meta), [project.translation, meta])
  const references = useMemo(() => splitUnits(project.reference ?? '', meta), [project.reference, meta])
  const count = Math.max(sources.length, translations.length)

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
    const list = Array.from(new Set(glossary.map(item => item.source.trim()).filter(Boolean)))
      .sort((a, b) => b.length - a.length)
      .slice(0, 30)
    return list.length ? new RegExp(`(${list.map(escapeRegExp).join('|')})`, 'gi') : null
  }, [glossary, highlightTerms, termMap.size])

  useEffect(() => { setPopover(null); setRefPop(null) }, [project.id])

  function toggleUnitReference(index: number, event: MouseEvent<HTMLButtonElement>) {
    const anchor = event.currentTarget.getBoundingClientRect()
    if (refPop?.index === index) { setRefPop(null); return }
    setRefPop({ index, anchor })
    onUnitReference(index)
  }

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
  }

  function updateUnit(index: number, value: string) {
    const next = Array.from({ length: count }, (_, i) => translations[i] ?? '')
    next[index] = value
    onChange({ translation: joinUnits(next, meta) })
  }

  return (
    <div className="cynthia-section-in flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white bg-white/50 px-3.5 py-2 text-xs font-semibold text-[#4d5c78]">
        <span>原文 {countWords(project.source)} 字 · 译文 {countWords(project.translation)} 字 · {count} 条</span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pr-1">
        {Array.from({ length: count }, (_, index) => {
          const source = sources[index] ?? ''
          const target = translations[index] ?? ''
          const label = timeLabel(meta.prefixes[index] ?? '')
          return (
            <div key={index} className="rounded-2xl border border-white bg-white/45 p-2.5 shadow-[inset_0_1px_1px_#fff]">
              <div className="mb-1.5 flex items-center gap-2 px-1 text-[11px] font-bold text-[#6a7893]">
                <span className="tabular-nums">{String(index + 1).padStart(2, '0')}</span>
                {label && <span className="truncate tabular-nums opacity-80">{label}</span>}
                <button
                  type="button"
                  onClick={event => toggleUnitReference(index, event)}
                  disabled={unitBusy !== null || !source.trim()}
                  aria-label={`第 ${index + 1} 条机翻参考`}
                  aria-expanded={refPop?.index === index}
                  title="只为这一条生成机翻参考，不覆盖人工译文"
                  className="liquid-press ml-auto inline-flex min-h-7 shrink-0 items-center gap-1 rounded-full border border-white bg-white/80 px-2 text-[11px] font-bold text-[#505da3] shadow-sm hover:bg-white disabled:opacity-50"
                >
                  {unitBusy === index ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                  机翻参考
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div
                  lang="en"
                  onMouseUp={event => handleSelection(event)}
                  onDoubleClick={event => handleSelection(event, true)}
                  className={`${fieldStyle} min-h-11 cursor-text px-3 py-2 text-sm leading-[1.7] whitespace-pre-wrap break-words select-text`}
                >
                  {source ? renderSource(source) : <span className="text-[#98a6c1]">—</span>}
                </div>
                <UnitInput value={target} hint={source} onChange={value => updateUnit(index, value)} />
              </div>
            </div>
          )
        })}
      </div>

      {refPop && showReference && unitBusy !== refPop.index && references[refPop.index]?.trim() && (
        <ReferencePopover
          key={`${refPop.index}-${references[refPop.index]}`}
          text={references[refPop.index]}
          anchor={refPop.anchor}
          onApply={() => { onApplyUnitReference(refPop.index); setRefPop(null) }}
          onClear={() => { onClearUnitReference(refPop.index); setRefPop(null) }}
          onClose={() => setRefPop(null)}
        />
      )}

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
