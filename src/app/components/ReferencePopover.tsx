import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Copy, Sparkles, Trash2, X } from 'lucide-react'

interface ReferencePopoverProps {
  text: string
  anchor: DOMRect
  onApply: () => void
  onClear: () => void
  onClose: () => void
}

type Position = { left: number; top: number; arrowTop: number; arrowLeft: number; side: 'left' | 'below'; arrowEdge: 'top' | 'bottom' }

/** 机翻参考结果：锚定「机翻参考」按钮，从按钮左侧伸出。 */
export default function ReferencePopover({ text, anchor, onApply, onClear, onClose }: ReferencePopoverProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<Position | null>(null)
  const width = Math.min(430, window.innerWidth - 24)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const height = el.offsetHeight
      const side: Position['side'] = anchor.left - width - 12 >= 12 ? 'left' : 'below'
      const centerY = anchor.top + anchor.height / 2
      const centerX = anchor.left + anchor.width / 2
      const clampTop = (value: number) => Math.max(12, Math.min(value, window.innerHeight - height - 12))
      // 左侧伸出时与按钮垂直居中，箭头正对按钮；空间不足才退到按钮下方。
      let top = side === 'left' ? centerY - height / 2 : anchor.bottom + 10
      let arrowEdge: Position['arrowEdge'] = 'top'
      if (side === 'below' && top + height > window.innerHeight - 12) {
        top = anchor.top - height - 10
        arrowEdge = 'bottom'
      }
      top = clampTop(top)
      const left = side === 'left'
        ? anchor.left - width - 12
        : Math.min(Math.max(12, anchor.right - width), window.innerWidth - width - 12)
      setPos({
        left,
        top,
        side,
        arrowEdge,
        arrowTop: Math.min(Math.max(12, centerY - top - 6), Math.max(12, height - 24)),
        arrowLeft: Math.min(Math.max(14, centerX - left - 6), width - 24),
      })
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

  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-label="机翻参考结果"
      style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, width, visibility: pos ? 'visible' : 'hidden' }}
      className={`liquid-surface liquid-edge fixed z-[110] backdrop-blur-xl backdrop-saturate-150 rounded-2xl border border-white bg-[#f6f8ff]/97 p-3.5 text-[#182440] shadow-[0_20px_50px_#2d3d7345] ${pos ? (pos.side === 'left' ? 'cynthia-pop-left' : 'cynthia-pop-up') : ''}`}
    >
      {pos?.side === 'left' && (
        <span aria-hidden="true" className="absolute -right-[6px] size-3 rotate-45 border-t border-r border-white bg-[#f6f8ff]" style={{ top: pos.arrowTop }} />
      )}
      {pos?.side === 'below' && (
        <span aria-hidden="true" className={`absolute size-3 rotate-45 border-white bg-[#f6f8ff] ${pos.arrowEdge === 'top' ? '-top-[6px] border-t border-l' : '-bottom-[6px] border-b border-r'}`} style={{ left: pos.arrowLeft }} />
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-2.5 py-1 text-[11px] font-extrabold text-indigo-900">
          <Sparkles aria-hidden="true" size={12} />机翻参考
        </span>
        <button type="button" aria-label="关闭机翻参考" onClick={onClose} className="grid size-7 place-items-center rounded-full text-[#5d6a83] hover:bg-white"><X size={14} /></button>
      </div>
      <p className="mt-2.5 max-h-52 overflow-y-auto text-sm leading-relaxed whitespace-pre-wrap break-words text-[#354360] select-text">{text}</p>
      <div className="mt-3 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClear}
          className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[#aebbd2] bg-white/70 px-2.5 text-xs font-bold text-[#5d6a83] hover:bg-white"
        ><Trash2 aria-hidden="true" size={12} />清除</button>
        <button
          type="button"
          onClick={onApply}
          className="inline-flex min-h-8 items-center gap-1 rounded-full bg-indigo-700 px-3 text-xs font-bold text-white shadow-[0_4px_12px_#4f46e533] hover:bg-indigo-800"
        ><Copy aria-hidden="true" size={12} />采用</button>
      </div>
    </div>,
    document.body,
  )
}
