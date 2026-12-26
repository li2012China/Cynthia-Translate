import { useEffect, useRef, useState } from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { Archive, ArchiveRestore, Ellipsis, PencilLine, Trash2 } from 'lucide-react'
import { listItem } from '../styles'

export type ProjectAction = 'rename' | 'archive' | 'restore' | 'delete'

interface ProjectRowProps {
  icon: typeof Archive
  label: string
  current?: boolean
  onClick: () => void
  onManage?: (action: ProjectAction) => void
  archived?: boolean
}

export default function ProjectRow({ icon: Icon, label, current, onClick, onManage, archived }: ProjectRowProps) {
  const trigger = useRef<HTMLButtonElement>(null)
  const pending = useRef<ProjectAction | null>(null)
  const closeTimer = useRef<number | null>(null)
  const [open, setOpen] = useState(false)
  const [closing, setClosing] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const optionStyle = 'flex min-h-11 cursor-default items-center gap-3 rounded-xl px-3 text-sm font-semibold outline-none data-[highlighted]:bg-indigo-100 data-[disabled]:text-[#52617b]'

  useEffect(() => () => { if (closeTimer.current) window.clearTimeout(closeTimer.current) }, [])

  /** 关闭时先播放退场动画再真正卸载菜单，避免只有弹出没有收起。 */
  function handleOpenChange(next: boolean) {
    if (next) {
      if (closeTimer.current) { window.clearTimeout(closeTimer.current); closeTimer.current = null }
      setClosing(false)
      setOpen(true)
      return
    }
    if (closeTimer.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setOpen(false)
      setConfirmingDelete(false)
      return
    }
    setClosing(true)
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null
      setOpen(false)
      setClosing(false)
      setConfirmingDelete(false)
    }, 265)
  }

  return (
    <div className={`flex min-w-0 items-stretch rounded-xl ${current ? 'bg-indigo-100' : ''}`}>
      <button type="button" className={`${listItem} min-w-0 flex-1 ${onManage ? 'rounded-r-none' : ''}`} aria-current={current} onClick={onClick}>
        <Icon aria-hidden="true" size={17} strokeWidth={1.8} className="shrink-0 text-[#505da3]" />
        <span className="min-w-0 flex-1 truncate" title={label}>{label}</span>
      </button>
      {onManage && (
        <DropdownMenu.Root open={open} onOpenChange={handleOpenChange}>
          <DropdownMenu.Trigger asChild>
            <button ref={trigger} type="button" aria-label={`${label}的更多选项`} className="grid min-h-11 w-11 shrink-0 place-items-center rounded-r-xl text-[#465579] hover:bg-white/75 data-[state=open]:bg-white/90">
              <Ellipsis aria-hidden="true" size={18} />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={5} collisionPadding={12} className={`liquid-surface backdrop-blur-xl backdrop-saturate-150 z-[130] w-44 rounded-2xl border border-white bg-[#f6f8ff]/97 p-1.5 text-[#182440] shadow-[0_10px_32px_#293f6f38] ${closing ? 'cynthia-menu-out' : open ? 'cynthia-menu-in' : ''}`} onCloseAutoFocus={event => {
              if (!pending.current) return
              event.preventDefault()
              trigger.current?.focus({ preventScroll: true })
              const action = pending.current
              pending.current = null
              onManage(action)
            }}>
              <DropdownMenu.Item className={optionStyle} onSelect={() => { pending.current = 'rename' }}><PencilLine aria-hidden="true" size={16} />重命名</DropdownMenu.Item>
              <DropdownMenu.Item className={optionStyle} onSelect={() => { pending.current = archived ? 'restore' : 'archive' }}>
                {archived ? <ArchiveRestore aria-hidden="true" size={16} /> : <Archive aria-hidden="true" size={16} />}
                {archived ? '取消归档' : '归档'}
              </DropdownMenu.Item>
              <DropdownMenu.Separator className="mx-2 my-1 h-px bg-slate-200" />
              <DropdownMenu.Item
                className={`${optionStyle} data-[highlighted]:bg-rose-100 ${confirmingDelete ? 'cynthia-menu-confirm bg-rose-50 font-extrabold text-rose-900' : 'text-rose-800'}`}
                title={confirmingDelete ? '再次点击确认删除' : undefined}
                onSelect={event => {
                  if (!confirmingDelete) {
                    event.preventDefault()
                    setConfirmingDelete(true)
                    return
                  }
                  pending.current = 'delete'
                }}
              >
                <Trash2 aria-hidden="true" size={16} />{confirmingDelete ? '确认删除' : '删除'}
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )}
    </div>
  )
}
