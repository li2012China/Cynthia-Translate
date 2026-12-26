import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Folder, GripVertical, Languages, LayoutGrid } from 'lucide-react'
import type { Panel } from '../../lib/types'
import { tabStyle } from '../styles'

export const panelIcons = { projects: Folder, editor: LayoutGrid, dictionary: Languages }

function slideCard(card: HTMLElement, x: number, y: number) {
  if (Math.abs(x) < 1 && Math.abs(y) < 1) return
  card.animate(
    [
      { transform: `translate3d(${x}px, ${y}px, 0)` },
      { transform: `translate3d(${-x * 0.07}px, ${-y * 0.07}px, 0)`, offset: 0.7 },
      { transform: 'translate3d(0, 0, 0)' },
    ],
    { id: 'panel-slide', duration: 520, easing: 'cubic-bezier(.22,1,.36,1)' },
  )
}

const allowPanelMotion = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches

interface TabProps {
  panel: Panel
  children: ReactNode
  onClick: () => void
  onHoverPanel: (target: Panel | null) => void
  onSwap: (panel: Panel, target: Panel | number) => void
  reorderable?: boolean
  expanded?: boolean
  controls?: string
  desktopOrder: readonly Panel[]
}

export default function Tab({
  panel,
  children,
  onClick,
  onHoverPanel,
  onSwap,
  reorderable = true,
  expanded,
  controls,
  desktopOrder,
}: TabProps) {
  const gesture = useRef<{ id: number; x: number; y: number; scrollX: number; scrollY: number; card: HTMLElement } | null>(null)
  const didDrag = useRef(false)
  const [dragging, setDragging] = useState(false)
  const Icon = panelIcons[panel]

  function targetAt({ clientX, clientY }: PointerEvent<HTMLButtonElement>) {
    const target = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>('[data-panel]')?.dataset.panel as Panel | undefined
    return desktopOrder.find(id => id === target && id !== panel) ?? null
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>, commit: boolean) {
    const start = gesture.current
    if (!start || start.id !== event.pointerId) return
    const target = commit && didDrag.current ? targetAt(event) : null
    const [x = 0, y = 0] = start.card.style.translate.split(' ').map(parseFloat)
    if (target) onSwap(panel, target)
    start.card.style.translate = ''
    delete start.card.dataset.lifted
    start.card.parentElement?.removeAttribute('data-lift-slot')
    gesture.current = null
    setDragging(false)
    onHoverPanel(null)
    if (!target && didDrag.current && allowPanelMotion()) slideCard(start.card, x, y)
  }

  return (
    <button
      id={`panel-tab-${panel}`}
      type="button"
      className={`${tabStyle} ${reorderable ? `touch-none select-none ${dragging ? 'cursor-grabbing' : 'cursor-grab'}` : ''}`}
      title={reorderable ? '拖拽或按方向键调换面板' : undefined}
      aria-describedby={reorderable ? 'panel-reorder-help' : undefined}
      aria-expanded={expanded}
      aria-controls={controls}
      onClick={event => {
        if (!didDrag.current || event.detail === 0) onClick()
        didDrag.current = false
      }}
      onPointerDown={event => {
        if (!reorderable || !event.isPrimary || event.button !== 0) return
        const card = event.currentTarget.closest<HTMLElement>('[data-panel]')
        if (!card) return
        didDrag.current = false
        gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, scrollX: window.scrollX, scrollY: window.scrollY, card }
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={event => {
        const start = gesture.current
        if (!start || start.id !== event.pointerId) return
        if (!didDrag.current && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 7) return
        if (!didDrag.current) {
          didDrag.current = true
          setDragging(true)
          start.card.getAnimations().find(animation => animation.id === 'panel-slide')?.cancel()
          start.card.dataset.lifted = 'true'
          start.card.parentElement?.setAttribute('data-lift-slot', 'true')
        }
        start.card.style.translate = `${event.clientX - start.x + window.scrollX - start.scrollX}px ${event.clientY - start.y + window.scrollY - start.scrollY}px`
        onHoverPanel(targetAt(event))
      }}
      onPointerUp={event => endDrag(event, true)}
      onPointerCancel={event => endDrag(event, false)}
      onLostPointerCapture={event => endDrag(event, false)}
      onKeyDown={event => {
        if (event.key === 'Escape' && gesture.current) {
          event.currentTarget.releasePointerCapture(gesture.current.id)
          return
        }
        if (!reorderable || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
        const direction = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : 0
        if (!direction) return
        event.preventDefault()
        onSwap(panel, direction)
      }}
    >
      <Icon aria-hidden="true" size={16} className="shrink-0 text-[#505da3]" />
      {children}
      {reorderable && <GripVertical aria-hidden="true" size={16} className="ml-1 shrink-0 text-[#5f6e8c]" />}
    </button>
  )
}
