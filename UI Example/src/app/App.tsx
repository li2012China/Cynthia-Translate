import { useLayoutEffect, useRef, useState, useSyncExternalStore, type ChangeEvent, type CSSProperties, type FormEvent, type PointerEvent, type ReactNode } from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { Archive, ArrowDownToLine, ArrowUpRight, BookOpen, CircleHelp, Ellipsis, FilePlus2, FileText, Folder, FolderOpen, GripVertical, Languages, LayoutGrid, Maximize2, Minimize2, PencilLine, Search, Sparkles, Trash2, X } from 'lucide-react'

type Project = { id: string; name: string; source: string; translation: string }
type ProjectAction = 'rename' | 'delete'
type ProjectDialog = { kind: 'create' } | { kind: ProjectAction; project: Project }
const desktopOrder = ['projects', 'editor', 'dictionary'] as const
type Panel = (typeof desktopOrder)[number]
const mobileOrder: readonly Panel[] = ['editor', 'projects', 'dictionary']
const panelNames: Record<Panel, string> = { projects: '项目', editor: '工程', dictionary: '翻译' }
const panelWidths: Record<Panel, string> = { projects: 'minmax(205px,0.87fr)', editor: 'minmax(0,2.48fr)', dictionary: 'minmax(228px,1fr)' }
const panelIcons = { projects: Folder, editor: LayoutGrid, dictionary: Languages }
const desktopQuery = '(min-width: 64rem)'
function subscribeToLayout(onChange: () => void) {
  const media = window.matchMedia(desktopQuery)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}
const isDesktopLayout = () => window.matchMedia(desktopQuery).matches
const initialLayout = () => true
const samples = [
  'Hello, world!',
  'Language is a bridge between cultures.',
  'Every word tells a story.',
  'The moon shines over the quiet city.',
  'Welcome to the library.',
  'Thank you for reading.',
]
const exampleProjects: Project[] = samples.map((source, i) => ({
  id: `example-${i}`, name: `示例项目${i + 1}`, source, translation: '',
}))
const workspaces: Project[] = samples.slice(0, 4).map((source, i) => ({
  id: `workspace-${i}`, name: `实例工作区${i + 1}`, source, translation: '',
}))
const dictionary = [
  ['hello', '你好；您好'], ['world', '世界'], ['hello, world!', '你好，世界！'],
  ['language', '语言'], ['bridge', '桥梁'], ['culture', '文化'], ['cultures', '文化（复数）'],
  ['word', '单词；词语'], ['story', '故事'], ['moon', '月亮'], ['shine', '照耀；发光'],
  ['shines', '照耀；发光'], ['quiet', '安静的'], ['city', '城市'], ['welcome', '欢迎'],
  ['library', '图书馆'], ['thank you', '谢谢'], ['read', '阅读'], ['reading', '阅读；读物'],
  ['translate', '翻译'], ['translation', '翻译；译文'], ['project', '项目'],
  ['faithfulness', '信'], ['expressiveness', '达'], ['elegance', '雅'],
]

const glass = 'border border-white/95 bg-white/54 shadow-[inset_0_1px_2px_#fff,0_12px_35px_#384a8214] backdrop-blur-2xl'
const panelStyle = `${glass} min-w-0 rounded-[26px] p-4 xl:p-5 data-[drop-target=true]:ring-2 data-[drop-target=true]:ring-indigo-500/70 data-[lifted=true]:pointer-events-none data-[lifted=true]:z-30 data-[lifted=true]:bg-white/85 data-[lifted=true]:shadow-[0_26px_70px_#263d7759,inset_0_1px_2px_#fff] motion-safe:data-[lifted=true]:scale-[1.018] motion-safe:transition-[scale,box-shadow] motion-safe:duration-150`
const tabStyle = 'flex min-h-11 w-fit max-w-full items-center gap-2 rounded-full border border-white/95 bg-white/65 px-3 text-sm font-bold shadow-[inset_0_1px_1px_#fff,0_3px_10px_#3a4b7912] hover:bg-white'
const listItem = 'group flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm font-medium break-words text-[#354360] hover:bg-white/75 aria-[current=true]:bg-indigo-100 aria-[current=true]:text-indigo-900'
const windowButton = 'grid size-11 shrink-0 place-items-center rounded-full text-[#394563] hover:bg-white disabled:text-slate-500 disabled:hover:bg-transparent'
const fieldStyle = 'rounded-2xl border border-[#aebbd2] bg-white/75 text-[#172442] placeholder:text-[#53627c] shadow-[inset_0_1px_3px_#3a4b7912]'

function StudioMark() {
  return (
    <div aria-hidden="true" className="relative isolate grid h-36 w-56 max-w-full place-items-center sm:h-44 sm:w-72">
      <svg viewBox="0 0 300 192" fill="none" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <radialGradient id="orb" cx=".29" cy=".18" r=".96">
            <stop stopColor="#fff" />
            <stop offset=".32" stopColor="#e6f2ff" />
            <stop offset=".72" stopColor="#becafa" />
            <stop offset="1" stopColor="#a79bea" />
          </radialGradient>
          <linearGradient id="rim" x1="71" y1="42" x2="226" y2="143" gradientUnits="userSpaceOnUse">
            <stop stopColor="#fff" />
            <stop offset=".48" stopColor="#d4ddff" />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
        </defs>
        <circle cx="152" cy="96" r="72" fill="url(#orb)" stroke="white" strokeWidth="1.8" className="drop-shadow-[0_14px_20px_#635fc342]" />
        <ellipse cx="151" cy="96" rx="118" ry="31" transform="rotate(-18 151 96)" stroke="url(#rim)" strokeWidth="2" />
        <ellipse cx="151" cy="96" rx="110" ry="27" transform="rotate(18 151 96)" stroke="white" strokeOpacity=".65" />
        <circle cx="49" cy="131" r="5" fill="#b6c7ff" stroke="white" />
        <circle cx="265" cy="68" r="4" fill="#d1bcfa" stroke="white" />
        <path d="M233 31v16m-8-8h16M68 51v12m-6-6h12" stroke="#737bb9" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span className="relative grid size-[74px] -rotate-6 place-items-center rounded-[24px] border border-white bg-white/68 text-[#444eae] shadow-[inset_0_1px_2px_white,0_9px_26px_#525b9940] backdrop-blur-md sm:size-[86px]">
        <Languages size={38} strokeWidth={1.65} />
      </span>
    </div>
  )
}

function ProjectRow({ icon: Icon, label, current, onClick, onManage }: { icon: typeof Folder; label: string; current?: boolean; onClick: () => void; onManage?: (action: ProjectAction) => void }) {
  const trigger = useRef<HTMLButtonElement>(null)
  const pending = useRef<ProjectAction | null>(null)
  const optionStyle = 'flex min-h-11 cursor-default items-center gap-3 rounded-xl px-3 text-sm font-semibold outline-none data-[highlighted]:bg-indigo-100 data-[disabled]:text-[#52617b]'
  return (
    <div className={`flex min-w-0 items-stretch rounded-xl ${current ? 'bg-indigo-100' : ''}`}>
      <button type="button" className={`${listItem} min-w-0 flex-1 ${onManage ? 'rounded-r-none' : ''}`} aria-current={current} onClick={onClick}>
        <Icon aria-hidden="true" size={17} strokeWidth={1.8} className="shrink-0 text-[#505da3]" />
        <span className="min-w-0 flex-1">{label}</span>
      </button>
      {onManage && (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button ref={trigger} type="button" aria-label={`${label}的更多选项`} className="grid min-h-11 w-11 shrink-0 place-items-center rounded-r-xl text-[#465579] hover:bg-white/75 data-[state=open]:bg-white/90">
              <Ellipsis aria-hidden="true" size={18} />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={5} collisionPadding={12} className="z-50 w-40 rounded-2xl border border-white bg-[#f6f8ff]/95 p-1.5 text-[#182440] shadow-[0_10px_32px_#293f6f38] backdrop-blur-xl [font-family:Manrope,'Noto_Sans_SC',sans-serif]" onCloseAutoFocus={event => {
              if (!pending.current) return
              event.preventDefault()
              trigger.current?.focus({ preventScroll: true })
              const action = pending.current
              pending.current = null
              onManage(action)
            }}>
              <DropdownMenu.Item className={optionStyle} onSelect={() => { pending.current = 'rename' }}><PencilLine aria-hidden="true" size={16} />重命名</DropdownMenu.Item>
              <DropdownMenu.Item className={optionStyle} disabled><Archive aria-hidden="true" size={16} />归档</DropdownMenu.Item>
              <DropdownMenu.Separator className="mx-2 my-1 h-px bg-slate-200" />
              <DropdownMenu.Item className={`${optionStyle} text-rose-800 data-[highlighted]:bg-rose-100`} onSelect={() => { pending.current = 'delete' }}><Trash2 aria-hidden="true" size={16} />删除</DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )}
    </div>
  )
}

function slideCard(card: HTMLElement, x: number, y: number) {
  if (Math.abs(x) < 1 && Math.abs(y) < 1) return
  card.animate(
    [{ transform: `translate3d(${x}px, ${y}px, 0)` }, { transform: 'translate3d(0, 0, 0)' }],
    { id: 'panel-slide', duration: 340, easing: 'cubic-bezier(.22,1,.36,1)' },
  )
}

const allowPanelMotion = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches

function Tab({ panel, children, onClick, onHoverPanel, onSwap, reorderable = true, expanded, controls }: {
  panel: Panel
  children: ReactNode
  onClick: () => void
  onHoverPanel: (target: Panel | null) => void
  onSwap: (panel: Panel, target: Panel | number) => void
  reorderable?: boolean
  expanded?: boolean
  controls?: string
}) {
  const gesture = useRef<{ id: number; x: number; y: number; scrollX: number; scrollY: number; card: HTMLElement } | null>(null)
  const didDrag = useRef(false)
  const [dragging, setDragging] = useState(false)
  const Icon = panelIcons[panel]

  function targetAt({ clientX, clientY }: PointerEvent<HTMLButtonElement>) {
    const target = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>('[data-panel]')?.dataset.panel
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

export default function App() {
  const [projects, setProjects] = useState(exampleProjects)
  const [spaces, setSpaces] = useState(workspaces)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [projectListOpen, setProjectListOpen] = useState(true)
  const [dictMode, setDictMode] = useState<'normal' | 'expanded' | 'closed'>('normal')
  const [query, setQuery] = useState('')
  const [name, setName] = useState('')
  const [projectDialog, setProjectDialog] = useState<ProjectDialog | null>(null)
  const [importError, setImportError] = useState('')
  const desktop = useSyncExternalStore(subscribeToLayout, isDesktopLayout, initialLayout)
  const [customOrder, setCustomOrder] = useState<Panel[] | null>(null)
  const [dropTarget, setDropTarget] = useState<Panel | null>(null)
  const [layoutMessage, setLayoutMessage] = useState('')
  const panelOrder = customOrder ?? (desktop ? desktopOrder : mobileOrder)
  const grid = useRef<HTMLDivElement>(null)
  const beforeSwap = useRef<Map<HTMLElement, DOMRect> | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const active = [...projects, ...spaces].find(project => project.id === activeId)
  const term = query.trim().toLowerCase().replace(/[.,!?;:，。！？；：]+$/, '')
  const matches = term ? dictionary.filter(([word, meaning]) =>
    word.startsWith(term) || meaning.includes(term) || word === query.trim().toLowerCase(),
  ) : []

  useLayoutEffect(() => {
    if (projectDialog && !dialog.current?.open) dialog.current?.showModal()
  }, [projectDialog])

  useLayoutEffect(() => {
    const positions = beforeSwap.current
    beforeSwap.current = null
    if (!positions) return
    for (const [card, before] of positions) {
      card.getAnimations().find(animation => animation.id === 'panel-slide')?.cancel()
      const after = card.getBoundingClientRect()
      slideCard(card, before.left - after.left, before.top - after.top)
    }
  }, [customOrder])

  function selectProject(id: string | null) {
    setActiveId(id)
    setQuery('')
    setImportError('')
  }

  function addProject(title: string, source = '') {
    const project = { id: crypto.randomUUID(), name: title, source, translation: '' }
    setProjects(current => [project, ...current])
    setProjectListOpen(true)
    selectProject(project.id)
  }

  function saveProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!projectDialog) return
    const title = name.trim()
    if (projectDialog.kind !== 'delete' && !title) return
    if (projectDialog.kind === 'create') {
      addProject(title)
    } else {
      const id = projectDialog.project.id
      const update = (items: Project[]) => projectDialog.kind === 'delete'
        ? items.filter(item => item.id !== id)
        : items.map(item => item.id === id ? { ...item, name: title } : item)
      if (id.startsWith('workspace-')) setSpaces(update)
      else setProjects(update)
      if (projectDialog.kind === 'delete') {
        if (activeId === id) selectProject(null)
        requestAnimationFrame(() => document.getElementById('panel-tab-projects')?.focus({ preventScroll: true }))
      }
    }
    dialog.current?.close()
  }

  function showNewProject() {
    setName('')
    setProjectDialog({ kind: 'create' })
  }

  function manageProject(kind: ProjectAction, project: Project) {
    setName(project.name)
    setProjectDialog({ kind, project })
  }

  async function importProject(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const source = await file.text()
      addProject(file.name.replace(/\.[^.]+$/, '') || file.name, source)
    } catch {
      setImportError('无法读取文件，请重试。')
    }
  }

  function editProject(field: 'source' | 'translation', value: string) {
    if (!active) return
    const update = (list: Project[]) => list.map(project =>
      project.id === active.id ? { ...project, [field]: value } : project,
    )
    if (active.id.startsWith('workspace-')) setSpaces(update)
    else setProjects(update)
  }

  function swapPanels(panel: Panel, target: Panel | number) {
    const from = panelOrder.indexOf(panel)
    const to = typeof target === 'number' ? from + target : panelOrder.indexOf(target)
    if (to < 0 || to >= panelOrder.length || to === from) return
    const next = [...panelOrder]
    next[from] = panelOrder[to]
    next[to] = panel
    if (allowPanelMotion() && grid.current) {
      beforeSwap.current = new Map(Array.from(grid.current.querySelectorAll<HTMLElement>('[data-panel]'), card => [card, card.getBoundingClientRect()]))
    }
    setCustomOrder(next)
    setLayoutMessage(`面板顺序：${next.map(id => panelNames[id]).join('、')}`)
    requestAnimationFrame(() => document.getElementById(`panel-tab-${panel}`)?.focus({ preventScroll: typeof target !== 'number' }))
  }

  const reorderProps = { onHoverPanel: setDropTarget, onSwap: swapPanels, reorderable: dictMode !== 'expanded' }
  const dialogTitle = projectDialog?.kind === 'delete' ? '删除项目' : projectDialog?.kind === 'rename' ? '重命名' : '新建项目'
  const panels = {
    projects: (
        <aside className={`${panelStyle} relative`} aria-label="项目" data-panel="projects" data-drop-target={dropTarget === 'projects'}>
          <Tab {...reorderProps} panel="projects" controls="project-list" expanded={projectListOpen} onClick={() => setProjectListOpen(open => !open)}>项目</Tab>
          <div className="mt-5 flex min-w-0 items-start gap-2.5 px-1">
            <span className="grid size-10 shrink-0 place-items-center rounded-[13px] border border-white/90 bg-[linear-gradient(145deg,#f9fcff,#dcdfff)] text-[#4548a0] shadow-sm"><Languages aria-hidden="true" size={21} /></span>
            <div className="min-w-0">
              <h2 lang="en" className="text-[1.28rem] leading-tight font-extrabold tracking-tight break-words">Cynthia Translate</h2>
              <p className="mt-0.5 text-sm font-medium text-[#4d5c78]">翻译工作台</p>
            </div>
          </div>
          <div id="project-list" hidden={!projectListOpen} className="mt-4">
            <div className="mt-3 rounded-2xl border border-white bg-white/40 p-1">
              <ProjectRow icon={FilePlus2} label="新建项目" onClick={showNewProject} />
              <ProjectRow icon={ArrowDownToLine} label="导入项目" onClick={() => fileInput.current?.click()} />
            </div>
            <h3 className="mt-5 mb-1 px-2.5 text-sm font-semibold text-[#4d5c78]">最近</h3>
            {projects.map(project => <ProjectRow key={project.id} icon={FileText} label={project.name} current={activeId === project.id} onClick={() => selectProject(project.id)} onManage={action => manageProject(action, project)} />)}
            {!projects.length && <p className="px-2.5 py-2 text-sm text-[#4d5c78]">暂无最近项目</p>}
            <h3 className="mt-4 mb-1 border-t border-[#8497ba]/25 px-2.5 pt-4 text-sm font-semibold text-[#4d5c78]">工作区</h3>
            {spaces.map(space => <ProjectRow key={space.id} icon={Folder} label={space.name} current={activeId === space.id} onClick={() => selectProject(space.id)} onManage={action => manageProject(action, space)} />)}
            {!spaces.length && <p className="px-2.5 py-2 text-sm text-[#4d5c78]">暂无工作区</p>}
          </div>
          <input ref={fileInput} type="file" accept=".txt,.md,text/plain,text/markdown" onChange={importProject} hidden />
        </aside>
    ),
    editor: (
        <main className={`${panelStyle} relative flex min-h-[480px] flex-col`} aria-label="工程" data-panel="editor" data-drop-target={dropTarget === 'editor'}>
          <Tab {...reorderProps} panel="editor" onClick={() => selectProject(null)}>工程</Tab>
          {importError && <p role="alert" className="mt-4 text-center text-red-800">{importError}</p>}
          {active ? (
            <section className="flex flex-1 flex-col gap-5 py-6 md:px-2">
              <div>
                <h1 className="text-3xl font-bold break-words">{active.name}</h1>
                <p className="mt-2 text-sm leading-relaxed text-[#4d5c78]">更改仅在本次会话中保留。选中原文中的单词可查询词典。</p>
              </div>
              <div className="grid flex-1 gap-4 xl:grid-cols-2">
                <label className="flex min-w-0 flex-col gap-2 text-sm font-semibold">原文
                  <textarea value={active.source} onChange={event => editProject('source', event.target.value)} onSelect={event => {
                    const { value, selectionStart, selectionEnd } = event.currentTarget
                    const selection = value.slice(selectionStart, selectionEnd).trim()
                    if (selection) {
                      setQuery(selection)
                      if (dictMode === 'closed') setDictMode('normal')
                    }
                  }} placeholder="输入或导入原文…" className={`${fieldStyle} min-h-32 flex-1 resize-y p-3 text-base font-normal`} />
                </label>
                <label className="flex min-w-0 flex-col gap-2 text-sm font-semibold">译文
                  <textarea value={active.translation} onChange={event => editProject('translation', event.target.value)} placeholder="在此输入译文…" className={`${fieldStyle} min-h-32 flex-1 resize-y p-3 text-base font-normal`} />
                </label>
              </div>
            </section>
          ) : (
            <section className="grid flex-1 place-content-center justify-items-center gap-5 px-1 py-7 text-center sm:px-3 sm:py-10">
              <StudioMark />
              <p className="flex items-center gap-2 rounded-full border border-white bg-white/65 px-3 py-1.5 text-xs font-extrabold tracking-[0.17em] text-[#46498b]" lang="en"><Sparkles aria-hidden="true" size={14} /> TRANSLATION STUDIO</p>
              <div className="min-w-0">
                <h1 className="text-[clamp(1.7rem,4.25vw,4rem)] leading-[1.18] font-bold tracking-[-0.055em]">信达雅 <span className="text-[#5753b5]">·</span> 整点啥</h1>
                <p lang="en" className="mt-2 text-lg font-semibold tracking-tight text-[#4e597a]">Cynthia Translate</p>
                <p className="mt-2 text-sm leading-relaxed text-[#4d5c78]">从一个项目开始，为文字找到恰当的表达。</p>
              </div>
              <div className="mt-2 grid w-full max-w-[520px] grid-cols-1 gap-3 min-[430px]:grid-cols-2">
                {[
                  { label: '新建一个项目', detail: '从空白文档开始', Icon: FilePlus2, color: 'bg-[#e7e4ff] text-[#473caf]', action: showNewProject },
                  { label: '打开一个项目', detail: '导入 TXT 或 Markdown', Icon: FolderOpen, color: 'bg-[#dceeff] text-[#205694]', action: () => fileInput.current?.click() },
                ].map(({ label, detail, Icon, color, action }) => (
                  <button type="button" key={label} onClick={action} className="group relative grid min-w-0 justify-items-start gap-3 rounded-[20px] border border-white bg-white/65 p-3.5 text-left shadow-[inset_0_1px_2px_white,0_5px_15px_#394c8214] hover:bg-white sm:p-4">
                    <span className={`grid size-11 place-items-center rounded-[14px] ${color}`}><Icon aria-hidden="true" size={23} strokeWidth={1.7} /></span>
                    <ArrowUpRight aria-hidden="true" className="absolute top-4 right-4 size-4 text-[#4d5c78] group-hover:text-indigo-700" />
                    <span className="min-w-0"><span className="block text-sm font-bold sm:text-base">{label}</span><span className="mt-1 block text-sm leading-snug text-[#4d5c78]">{detail}</span></span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </main>
    ),
    dictionary: (
        <aside aria-label="翻译" data-panel="dictionary" data-drop-target={dropTarget === 'dictionary'} className={`${panelStyle} flex flex-col ${dictMode === 'expanded' ? 'fixed inset-x-3 top-16 bottom-3 z-35 overflow-y-auto bg-[#eef2ff]/95! shadow-[0_0_0_100vmax_#3f4b713c]! sm:inset-x-6' : 'relative min-h-80'}`}>
          <Tab {...reorderProps} panel="dictionary" controls="dictionary-content" expanded={dictMode !== 'closed'} onClick={() => {
              if (dictMode === 'closed') setDictMode('normal')
              requestAnimationFrame(() => search.current?.focus())
          }}>翻译</Tab>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold tracking-tight">词典</h2>
            <span className="rounded-full border border-white bg-white/70 px-2.5 py-1 text-xs font-bold text-[#454f8d]">英 ⇄ 中</span>
          </div>
          {dictMode === 'closed' ? (
            <button id="dictionary-content" type="button" className="mt-4 min-h-11 self-start rounded-full border border-white bg-white/70 px-4 text-sm font-semibold hover:bg-white" onClick={() => {
              setDictMode('normal')
              requestAnimationFrame(() => search.current?.focus())
            }}>显示翻译面板</button>
          ) : (
            <div id="dictionary-content" className="mt-4 flex flex-1 flex-col">
              <label className="relative block">
                <Search aria-hidden="true" size={17} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[#4d5c78]" />
                <input ref={search} type="search" aria-label="搜索单词" placeholder="搜索单词…" value={query} onChange={event => setQuery(event.target.value)} className={`${fieldStyle} min-h-11 w-full min-w-0 py-2 pr-3 pl-9 text-sm`} />
              </label>
              {!query.trim() ? (
                <div className="grid flex-1 place-content-center justify-items-center gap-3 px-1 py-9 text-center">
                  <span className="grid size-[68px] place-items-center rounded-[22px] border border-white bg-[linear-gradient(145deg,#fff,#e3e8ff)] text-[#5054a6] shadow-[inset_0_1px_2px_white,0_6px_18px_#6261a92b]"><BookOpen aria-hidden="true" size={28} strokeWidth={1.65} /></span>
                  <p className="text-base font-bold">查找词汇</p>
                  <p className="max-w-[18em] text-sm leading-relaxed text-[#4d5c78]">输入单词，或在工程中选中原文，释义会显示在这里。</p>
                </div>
              ) : (
                <div aria-live="polite" className="flex-1 space-y-4 px-2 py-5">
                  <h3 className="text-sm font-semibold text-[#4d5c78]">内置词典 · {matches.length} 条结果</h3>
                  {matches.length ? <dl className="space-y-3">
                    {matches.map(([word, meaning]) => <div key={word} className="border-b border-[#8497ba]/35 pb-3">
                      <dt lang="en" className="text-xl font-bold break-words">{word}</dt>
                      <dd className="mt-1 text-base">{meaning}</dd>
                    </div>)}
                  </dl> : <p className="text-base break-words">未找到「{query.trim()}」。试试 hello、world 或 你好。</p>}
                </div>
              )}
              <div className="mt-auto flex items-start gap-2 rounded-2xl border border-white bg-white/50 p-3 text-sm leading-relaxed text-[#435379]">
                <CircleHelp aria-hidden="true" size={16} className="mt-[3px] shrink-0" />
                <p>试试 <button type="button" className="-my-2 inline-flex min-h-11 items-center rounded px-1 font-bold text-indigo-800 underline underline-offset-2" onClick={() => setQuery('hello')}>hello</button> 查询释义。</p>
              </div>
            </div>
          )}
        </aside>
    ),
  }

  return (
    <div lang="zh-CN" className="min-h-dvh overflow-x-clip bg-[#e9eeff] bg-[radial-gradient(ellipse_at_5%_10%,#effaff_0%,transparent_46%),radial-gradient(ellipse_at_82%_14%,#dcd7ff_0%,transparent_56%),radial-gradient(ellipse_at_44%_74%,#f5f7ff_0%,transparent_52%),linear-gradient(125deg,#d9e9fc,#f0e7fc)] bg-fixed text-[#182440] [font-family:Manrope,'Noto_Sans_SC',sans-serif] [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-indigo-700">
      <p id="panel-reorder-help" className="sr-only">拖到另一个面板即可换位，也可以按方向键调换相邻面板。</p>
      <p role="status" className="sr-only">{layoutMessage}</p>
        <div role="group" aria-label="翻译窗口控制" className={`${glass} fixed top-2 right-3 z-40 flex items-center rounded-full px-0.5 sm:right-6`}>
          <button type="button" className={windowButton} disabled={dictMode === 'closed'} aria-label={dictMode === 'expanded' ? '还原翻译面板' : '最大化翻译面板'} aria-pressed={dictMode === 'expanded'} title={dictMode === 'expanded' ? '还原翻译面板' : '最大化翻译面板'} onClick={() => setDictMode(mode => mode === 'expanded' ? 'normal' : 'expanded')}>
            {dictMode === 'expanded' ? <Minimize2 aria-hidden="true" size={17} /> : <Maximize2 aria-hidden="true" size={17} />}
          </button>
          <button type="button" className={`${windowButton} hover:text-rose-800`} disabled={dictMode === 'closed'} aria-label="关闭翻译面板" title="关闭翻译面板" onClick={() => {
            setDictMode('closed')
            requestAnimationFrame(() => document.getElementById('panel-tab-dictionary')?.focus({ preventScroll: true }))
          }}><X aria-hidden="true" size={19} /></button>
        </div>
      <div
        ref={grid}
        className="mx-auto grid w-[calc(100%-24px)] max-w-[1440px] grid-cols-1 gap-4 pt-16 pb-4 sm:w-[calc(100%-48px)] lg:min-h-dvh lg:[grid-template-columns:var(--panel-columns)]"
        style={{ '--panel-columns': panelOrder.map(id => panelWidths[id]).join(' ') } as CSSProperties}
      >
        {panelOrder.map(id => <div key={id} className={`grid min-w-0 rounded-[26px] data-[lift-slot=true]:outline-2 data-[lift-slot=true]:outline-dashed data-[lift-slot=true]:outline-offset-[-3px] data-[lift-slot=true]:outline-indigo-400/70 ${id === 'dictionary' && dictMode === 'expanded' ? 'min-h-80' : ''}`}>{panels[id]}</div>)}
      </div>

      <dialog ref={dialog} role={projectDialog?.kind === 'delete' ? 'alertdialog' : undefined} aria-labelledby="project-dialog-title" aria-describedby="project-dialog-description" onClose={() => setProjectDialog(null)} className="m-auto w-[min(420px,calc(100%-32px))] rounded-[26px] border border-white bg-[#f5f7ff]/95 p-6 text-[#182440] shadow-2xl backdrop:bg-[#293f6f]/35 backdrop:backdrop-blur-sm">
        <form onSubmit={saveProject} className="grid gap-4">
          <h2 id="project-dialog-title" className="text-2xl font-bold">{dialogTitle}</h2>
          {projectDialog?.kind === 'delete' ? (
            <p id="project-dialog-description" className="text-sm leading-relaxed break-words text-[#4d5c78]">确定删除「{projectDialog.project.name}」？本次会话中的原文和译文也会移除，此操作无法撤销。</p>
          ) : (
            <>
              <label className="grid gap-2 text-sm font-semibold">项目名称
                <input autoFocus required maxLength={80} value={name} onChange={event => setName(event.target.value)} placeholder="输入项目名称" className={`${fieldStyle} min-h-11 px-3 text-base font-normal`} />
              </label>
              <p id="project-dialog-description" className="text-sm text-[#4d5c78]">项目仅在本次会话中保留。</p>
            </>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="min-h-11 rounded-full border border-[#aebbd2] bg-white/70 px-4 font-semibold hover:bg-white" onClick={() => dialog.current?.close()}>取消</button>
            <button type="submit" disabled={projectDialog?.kind !== 'delete' && !name.trim()} className={`min-h-11 rounded-full px-4 font-semibold text-white disabled:bg-[#60698a] ${projectDialog?.kind === 'delete' ? 'bg-rose-700 hover:bg-rose-800' : 'bg-indigo-700 hover:bg-indigo-800'}`}>
              {projectDialog?.kind === 'delete' ? '删除' : projectDialog?.kind === 'rename' ? '保存' : '创建'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  )
}
