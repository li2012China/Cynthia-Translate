import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Languages, Menu as MenuIcon, Minus, Settings2, X } from 'lucide-react'
import { desktopAPI } from '../../lib/desktop'

export type TitleAction = 'import' | 'export' | 'settings' | 'data' | 'packs' | 'quit'

interface TitleBarProps {
  onAction: (action: TitleAction) => void
}

const dragStyle = { WebkitAppRegion: 'drag' } as CSSProperties
const noDragStyle = { WebkitAppRegion: 'no-drag' } as CSSProperties
const titleButton = 'liquid-press grid size-9 shrink-0 place-items-center rounded-full text-[#394563] hover:bg-white disabled:opacity-45 disabled:hover:bg-transparent'

/** Windows 风格窗口字形：最大化是方框，还原是前后叠放的两个方框。 */
function WindowMaximizeGlyph() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.4" y="3.4" width="13.2" height="13.2" rx="1.4" />
    </svg>
  )
}

function WindowRestoreGlyph() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
      <path d="M7.2 3.4h9.4v9.4" strokeLinecap="round" />
      <rect x="3.4" y="7.2" width="9.4" height="9.4" rx="1.2" />
    </svg>
  )
}

const menuItems: Array<{ action: TitleAction; label: string; hint?: string } | 'divider'> = [
  { action: 'import', label: '导入文本…', hint: 'Ctrl+O' },
  { action: 'export', label: '导出对照稿', hint: 'Ctrl+S' },
  { action: 'settings', label: '设置…', hint: 'Ctrl+,' },
  'divider',
  { action: 'data', label: '打开本机数据目录' },
  { action: 'packs', label: '打开离线模型目录' },
  'divider',
  { action: 'quit', label: '退出' },
]

/** 无边框窗口的自绘标题栏：可拖拽，右上角按钮直接控制整个窗口。 */
export default function TitleBar({ onAction }: TitleBarProps) {
  const api = desktopAPI()
  const [maximized, setMaximized] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!api) return
    let alive = true
    void api.windowIsMaximized().then(value => { if (alive) setMaximized(value) }).catch(() => {})
    return () => { alive = false }
  }, [api])

  useEffect(() => {
    if (!api) return
    return api.onWindowState(state => setMaximized(state.maximized))
  }, [api])

  useEffect(() => {
    if (!menuOpen) return
    const close = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  function act(action: TitleAction) {
    setMenuOpen(false)
    onAction(action)
  }

  return (
    <header
      className="liquid-surface fixed inset-x-0 top-0 z-50 flex h-[48px] items-center justify-between gap-3 border-b border-white/70 bg-white/40 px-3 backdrop-blur-xl backdrop-saturate-150 select-none"
      style={dragStyle}
      onDoubleClick={event => {
        if (event.target instanceof Element && event.target.closest('button')) return
        void api?.windowToggleMaximize().then(setMaximized).catch(() => {})
      }}
    >
      <div className="flex min-w-0 items-center gap-2" ref={menuRef} style={noDragStyle}>
        <button
          type="button"
          aria-label="应用菜单"
          aria-expanded={menuOpen}
          title="应用菜单"
          onClick={() => setMenuOpen(open => !open)}
          className={`${titleButton} ${menuOpen ? 'bg-white' : ''}`}
        ><MenuIcon aria-hidden="true" size={17} /></button>
        {menuOpen && (
          <div role="menu" aria-label="应用菜单" className="liquid-surface backdrop-blur-2xl cynthia-pop-up absolute top-[46px] left-3 w-60 rounded-2xl border border-white/95 bg-[#f5f7ff]/95 p-1.5 shadow-[0_18px_45px_#263d7740]">
            {menuItems.map((item, index) => item === 'divider'
              ? <div key={`divider-${index}`} className="my-1 h-px bg-[#8497ba]/30" />
              : (
                <button
                  key={item.action}
                  type="button"
                  role="menuitem"
                  onClick={() => act(item.action)}
                  className="flex min-h-9 w-full items-center justify-between gap-3 rounded-xl px-3 text-left text-[13px] font-medium text-[#354360] hover:bg-white"
                >
                  <span>{item.label}</span>{item.hint && <span className="text-[11px] text-[#7c88a3]">{item.hint}</span>}
                </button>
              ))}
          </div>
        )}
        <span className="grid size-7 shrink-0 place-items-center rounded-[10px] border border-white bg-white/75 text-[#5054a6] shadow-[inset_0_1px_2px_#fff]"><Languages aria-hidden="true" size={16} /></span>
        <span lang="en" className="truncate text-[13px] font-extrabold tracking-tight">Cynthia Translate</span>
      </div>

      <div
        role="group"
        aria-label="窗口控制"
        className="liquid-surface flex items-center gap-0.5 rounded-full border border-white/95 bg-white/65 px-1 shadow-[inset_0_1px_1px_#fff,0_3px_10px_#3a4b7912]"
        style={noDragStyle}
      >
        <button type="button" className={titleButton} aria-label="打开设置" title="设置与数据管理" onClick={() => act('settings')}>
          <Settings2 aria-hidden="true" size={16} />
        </button>
        <button type="button" className={titleButton} disabled={!api} aria-label="最小化窗口" title="最小化窗口" onClick={() => void api?.windowMinimize()}>
          <Minus aria-hidden="true" size={17} />
        </button>
        <button
          type="button"
          className={titleButton}
          disabled={!api}
          aria-label={maximized ? '还原窗口' : '最大化窗口'}
          aria-pressed={maximized}
          title={maximized ? '还原窗口' : '最大化窗口'}
          onClick={() => void api?.windowToggleMaximize().then(setMaximized).catch(() => {})}
        >
          {maximized ? <WindowRestoreGlyph /> : <WindowMaximizeGlyph />}
        </button>
        <button type="button" className={`${titleButton} hover:bg-rose-100 hover:text-rose-800`} disabled={!api} aria-label="关闭窗口" title="关闭窗口" onClick={() => void api?.windowClose()}>
          <X aria-hidden="true" size={18} />
        </button>
      </div>
    </header>
  )
}
