import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BookOpen, Loader2, Plus, Volume2, X } from 'lucide-react'
import type { DictionaryEntry } from '../../lib/dictionary'
import { lookupUapiWord, primaryMeaning, resolveUapiAudio, splitMeaning, type UapiEntry } from '../../lib/uapiDictionary'
import type { GlossaryEntry } from '../../lib/types'
import { pillButton } from '../styles'

interface WordPopoverProps {
  term: string
  anchor: DOMRect
  matches: DictionaryEntry[]
  glossary: GlossaryEntry[]
  apiKey?: string
  onClose: () => void
  onAddGlossary: (source: string, target: string) => void
  onOpenDetail: (term: string) => void
}

type Position = { left: number; top: number; arrowLeft: number; placement: 'below' | 'above' }

export default function WordPopover({
  term,
  anchor,
  matches,
  glossary,
  apiKey,
  onClose,
  onAddGlossary,
  onOpenDetail,
}: WordPopoverProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<Position | null>(null)
  const [entry, setEntry] = useState<UapiEntry | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [customTarget, setCustomTarget] = useState('')
  const [added, setAdded] = useState(false)
  const [touched, setTouched] = useState(false)

  const width = 320
  const exactTerm = term.trim().toLowerCase().replace(/[.,!?;:，。！？；：]+$/, '')
  const known = glossary.find(item => item.source.trim().toLowerCase() === exactTerm)
  const fallbackMeaning = matches[0]?.meaning.split('；')[0].split(';')[0].trim() ?? ''
  const suggested = entry ? primaryMeaning(entry) : fallbackMeaning

  useEffect(() => {
    setTouched(false)
    setAdded(false)
    setCustomTarget('')
  }, [term])

  useEffect(() => {
    const controller = new AbortController()
    setEntry(null)
    setError('')
    setLoading(true)
    lookupUapiWord(term, { apiKey, signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setEntry(result.entry) })
      .catch(err => {
        if (!controller.signal.aborted && err?.kind !== 'not-found' && err?.kind !== 'unsupported') {
          setError(err instanceof Error ? err.message : '在线词典暂不可用')
        }
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [term, apiKey])

  /** 浮层挂到 body，位置直接由选词矩形计算，不受面板 transform / overflow 影响。 */
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const height = el.offsetHeight
      const center = anchor.left + anchor.width / 2
      const left = Math.min(Math.max(12, center - width / 2), window.innerWidth - width - 12)
      let top = anchor.bottom + 10
      let placement: Position['placement'] = 'below'
      if (top + height > window.innerHeight - 12 && anchor.top - height - 10 > 12) {
        top = anchor.top - height - 10
        placement = 'above'
      }
      top = Math.max(12, Math.min(top, window.innerHeight - height - 12))
      setPos({ left, top, placement, arrowLeft: Math.min(Math.max(12, center - left - 6), width - 24) })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [anchor, width])

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    const onScroll = (event: Event) => {
      if (!ref.current?.contains(event.target as Node)) onClose()
    }
    document.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onClose)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onClose)
    }
  }, [onClose])

  const phonetic = entry?.phonetics?.uk?.text || entry?.phonetics?.us?.text
  const audio = entry?.phonetics?.uk?.audio || entry?.phonetics?.us?.audio

  function addTerm(target: string) {
    if (!target.trim()) return
    onAddGlossary(term.trim(), target.trim())
    setAdded(true)
    setCustomTarget('')
  }

  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-label={`「${term}」快捷查词`}
      style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, width, visibility: pos ? 'visible' : 'hidden' }}
      className={`liquid-surface liquid-edge fixed z-[120] backdrop-blur-xl backdrop-saturate-150 rounded-2xl border border-white bg-[#f8faff]/98 p-3 text-[#182440] select-text shadow-[0_18px_45px_#2d3d7338] ${pos ? 'cynthia-pop-up' : ''}`}
    >
      {pos && (
        <span
          aria-hidden="true"
          className={`absolute size-3 rotate-45 border-white bg-[#f8faff] ${pos.placement === 'below' ? '-top-[6px] border-t border-l' : '-bottom-[6px] border-b border-r'}`}
          style={{ left: pos.arrowLeft }}
        />
      )}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#6b7799]">
            快捷查词
            {loading && <Loader2 aria-hidden="true" size={11} className="animate-spin text-indigo-700" />}
            {entry && <span className="rounded bg-indigo-100 px-1 py-0.5 text-[9px] text-indigo-900">UAPI</span>}
          </p>
          <p className="truncate text-base font-extrabold">{term}</p>
          {phonetic && (
            <p className="flex items-center gap-1 text-[11px] text-[#5d6a83]">
              /{phonetic}/
              {audio && <button type="button" aria-label="播放发音" title="播放发音" onClick={() => { void resolveUapiAudio(audio, apiKey).then(url => { if (url) void new Audio(url).play().catch(() => {}) }) }} className="grid size-5 place-items-center rounded-full hover:bg-indigo-100"><Volume2 aria-hidden="true" size={12} /></button>}
            </p>
          )}
        </div>
        <button type="button" aria-label="关闭查词浮层" onClick={onClose} className="grid size-7 shrink-0 place-items-center rounded-full text-[#5d6a83] hover:bg-white"><X size={14} /></button>
      </div>

      {known && (
        <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50/90 px-2.5 py-2 text-xs">
          <span className="font-bold text-amber-900">已设术语：</span>
          <span className="font-semibold text-amber-950">{known.source} → {known.target}</span>
        </div>
      )}

      {entry?.definitions?.length ? (
        <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto text-xs leading-relaxed">
          {entry.definitions.slice(0, 4).map((item, index) => {
            const parsed = splitMeaning(item.meaning || '')
            const pos = item.part_of_speech || parsed.pos
            return (
              <li key={index} className="flex items-baseline gap-1.5 border-b border-[#8497ba]/20 pb-1.5 last:border-0">
                {pos && <span className="shrink-0 font-bold text-indigo-900">{pos}</span>}
                <span className="text-[#364564]">{parsed.text}</span>
              </li>
            )
          })}
        </ul>
      ) : matches.length ? (
        <ul className="mt-2 max-h-32 space-y-1.5 overflow-y-auto text-sm">
          {matches.slice(0, 3).map(item => (
            <li key={item.word} className="flex items-baseline gap-2 border-b border-[#8497ba]/20 pb-1.5 last:border-0">
              <span className="font-bold">{item.word}</span>
              <span className="text-xs text-[#4d5c78]">{item.meaning}</span>
            </li>
          ))}
        </ul>
      ) : !known ? (
        <p className="mt-2 text-xs text-[#4d5c78]">{loading ? '正在查询在线词典…' : error || '词典未收录，可手动设为术语，或在右侧详查。'}</p>
      ) : null}

      {!known && (
        <div className="mt-2.5 flex items-center gap-1.5">
          <input
            aria-label="固定译法"
            value={touched ? customTarget : suggested}
            onChange={event => { setCustomTarget(event.target.value); setTouched(true) }}
            placeholder="固定译法"
            className="min-h-8 min-w-0 flex-1 rounded-lg border border-[#aebbd2] bg-white/90 px-2 text-xs outline-none"
          />
          <button type="button" disabled={!(touched ? customTarget : suggested).trim() || added} onClick={() => addTerm(touched ? customTarget : suggested)} className={pillButton + ' min-h-8 px-2.5'}>
            <Plus size={13} />{added ? '已加入' : '设为术语'}
          </button>
        </div>
      )}

      <button type="button" onClick={() => { onOpenDetail(term); onClose() }} className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-white bg-white/75 py-1.5 text-xs font-bold text-indigo-900 hover:bg-white">
        <BookOpen size={13} />在右侧词典详查
      </button>
    </div>,
    document.body,
  )
}
