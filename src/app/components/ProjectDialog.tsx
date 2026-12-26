import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Project } from '../../lib/types'
import { fieldStyle } from '../styles'

export type ProjectDialogState =
  | { kind: 'create' }
  | { kind: 'rename'; project: Project }
  | { kind: 'archive'; project: Project }

interface ProjectDialogProps {
  dialog: ProjectDialogState | null
  onClose: () => void
  onSubmit: (name: string) => void
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function ProjectDialog({ dialog, onClose, onSubmit }: ProjectDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const timer = useRef<number | null>(null)
  const [name, setName] = useState('')
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    if (!dialog) return
    setLeaving(false)
    setName(dialog.kind === 'create' ? '' : dialog.project.name)
    if (!ref.current?.open) ref.current?.showModal()
  }, [dialog])

  // 仅在卸载时清理定时器，避免 effect 重跑打断退出动画。
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  if (!dialog) return null
  const title = dialog.kind === 'archive' ? '归档项目' : dialog.kind === 'rename' ? '重命名' : '新建项目'

  function requestClose() {
    if (leaving) return
    if (prefersReducedMotion()) { ref.current?.close(); return }
    setLeaving(true)
    timer.current = window.setTimeout(() => ref.current?.close(), 220)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (leaving || (dialog?.kind !== 'archive' && !name.trim())) return
    if (prefersReducedMotion()) { onSubmit(name.trim()); return }
    setLeaving(true)
    timer.current = window.setTimeout(() => onSubmit(name.trim()), 190)
  }

  return (
    <dialog
      ref={ref}
      role={dialog.kind === 'archive' ? 'alertdialog' : undefined}
      aria-labelledby="project-dialog-title"
      aria-describedby="project-dialog-description"
      onClose={onClose}
      onCancel={event => { event.preventDefault(); requestClose() }}
      className={`liquid-surface liquid-edge m-auto w-[min(420px,calc(100%-32px))] rounded-[26px] border border-white bg-[#f5f7ff]/95 p-6 text-[#182440] shadow-2xl ${leaving ? 'cynthia-dialog-out' : ''}`}
    >
      <form onSubmit={submit} className="grid gap-4">
        <h2 id="project-dialog-title" className="text-2xl font-bold">{title}</h2>
        {dialog.kind === 'archive' ? (
          <p id="project-dialog-description" className="text-sm leading-relaxed break-words text-[#4d5c78]">
            确定归档「{dialog.project.name}」？归档后仍可在项目面板底部恢复。
          </p>
        ) : (
          <>
            <label className="grid gap-2 text-sm font-semibold">项目名称
              <input autoFocus required maxLength={80} value={name} onChange={event => setName(event.target.value)} placeholder="输入项目名称" className={`${fieldStyle} min-h-11 px-3 text-base font-normal`} />
            </label>
            <p id="project-dialog-description" className="text-sm text-[#4d5c78]">所有内容都会自动保存在本机。</p>
          </>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="min-h-11 rounded-full border border-[#aebbd2] bg-white/70 px-4 font-semibold hover:bg-white" onClick={requestClose}>取消</button>
          <button type="submit" disabled={dialog.kind !== 'archive' && !name.trim()} className="min-h-11 rounded-full bg-indigo-700 px-4 font-semibold text-white hover:bg-indigo-800 disabled:bg-[#60698a]">
            {dialog.kind === 'archive' ? '归档' : dialog.kind === 'rename' ? '保存' : '创建'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
