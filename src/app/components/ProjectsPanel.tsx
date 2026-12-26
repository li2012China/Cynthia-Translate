import { useRef } from 'react'
import { ArrowDownToLine, FilePlus2, FileText, Folder, HardDrive, Settings2 } from 'lucide-react'
import type { Panel, Project } from '../../lib/types'
import { panelStyle } from '../styles'
import ProjectRow, { type ProjectAction } from './ProjectRow'
import Tab from './Tab'

interface ProjectsPanelProps {
  projects: Project[]
  activeId: string | null
  showArchived: boolean
  dropTarget: Panel | null
  desktopOrder: readonly Panel[]
  onFocusList: () => void
  onToggleArchived: () => void
  onSelect: (id: string | null) => void
  onNew: () => void
  onImport: (file: File) => void
  onAction: (action: ProjectAction, project: Project) => void
  onOpenSettings: () => void
  onHoverPanel: (target: Panel | null) => void
  onSwap: (panel: Panel, target: Panel | number) => void
}

export default function ProjectsPanel({
  projects,
  activeId,
  showArchived,
  dropTarget,
  desktopOrder,
  onFocusList,
  onToggleArchived,
  onSelect,
  onNew,
  onImport,
  onAction,
  onOpenSettings,
  onHoverPanel,
  onSwap,
}: ProjectsPanelProps) {
  const fileInput = useRef<HTMLInputElement>(null)
  const lastImport = useRef('')
  const recent = projects.filter(item => item.group === 'recent' && !item.archived)
  const workspaces = projects.filter(item => item.group === 'workspace' && !item.archived)
  const archived = projects.filter(item => item.archived)

  return (
    <aside className={`${panelStyle} relative flex flex-col`} aria-label="项目" data-panel="projects" data-drop-target={dropTarget === 'projects'}>
      <Tab panel="projects" controls="project-list" expanded onClick={onFocusList} onHoverPanel={onHoverPanel} onSwap={onSwap} desktopOrder={desktopOrder}>项目</Tab>

      <div className="mt-5 flex min-w-0 items-start gap-2.5 px-1">
        <span className="grid size-10 shrink-0 place-items-center rounded-[13px] border border-white/90 bg-[linear-gradient(145deg,#f9fcff,#dcdfff)] text-[#4548a0] shadow-sm"><LanguagesMark /></span>
        <div className="min-w-0">
          <h2 lang="en" className="text-[clamp(0.94rem,1.35vw,1.28rem)] leading-tight font-extrabold tracking-tight whitespace-nowrap">Cynthia Translate</h2>
        </div>
      </div>

      <div id="project-list" className="liquid-stagger mt-4 flex flex-1 flex-col">
        <div className="mt-3 rounded-2xl border border-white bg-white/40 p-1">
          <ProjectRow icon={FilePlus2} label="新建项目" onClick={onNew} />
          <ProjectRow icon={ArrowDownToLine} label="导入项目" onClick={() => fileInput.current?.click()} />
        </div>

        <div className="mt-5 flex-1 overflow-y-auto pr-0.5">
          <h3 className="mb-1 px-2.5 text-sm font-semibold text-[#4d5c78]">最近</h3>
          {recent.map(project => (
            <ProjectRow key={project.id} icon={FileText} label={project.name} current={activeId === project.id} onClick={() => onSelect(project.id)} onManage={action => onAction(action, project)} />
          ))}
          {!recent.length && <p className="px-2.5 py-2 text-sm text-[#4d5c78]">暂无最近项目</p>}

          <h3 className="mt-4 mb-1 border-t border-[#8497ba]/25 px-2.5 pt-4 text-sm font-semibold text-[#4d5c78]">工作区</h3>
          {workspaces.map(project => (
            <ProjectRow key={project.id} icon={Folder} label={project.name} current={activeId === project.id} onClick={() => onSelect(project.id)} onManage={action => onAction(action, project)} />
          ))}
          {!workspaces.length && <p className="px-2.5 py-2 text-sm text-[#4d5c78]">暂无工作区</p>}

          {showArchived && (
            <>
              <h3 className="mt-4 mb-1 border-t border-[#8497ba]/25 px-2.5 pt-4 text-sm font-semibold text-[#4d5c78]">已归档</h3>
              {archived.map(project => (
                <ProjectRow key={project.id} icon={Folder} label={project.name} archived current={activeId === project.id} onClick={() => onSelect(project.id)} onManage={action => onAction(action, project)} />
              ))}
              {!archived.length && <p className="px-2.5 py-2 text-sm text-[#4d5c78]">暂无归档项目</p>}
            </>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-1 border-t border-[#8497ba]/25 pt-3">
          <button type="button" onClick={onToggleArchived} className="rounded-full px-2.5 py-1.5 text-xs font-semibold text-[#4d5c78] hover:bg-white/80 hover:text-[#182440]">
            {showArchived ? '隐藏归档' : `已归档 ${archived.length}`}
          </button>
          <button type="button" onClick={onOpenSettings} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold text-[#4d5c78] hover:bg-white/80 hover:text-[#182440]">
            <Settings2 aria-hidden="true" size={14} />设置
          </button>
        </div>
        <p className="mt-2 flex items-center gap-1.5 px-2.5 text-[11px] font-medium text-[#5d6a83]"><HardDrive aria-hidden="true" size={12} />所有项目自动保存在本机</p>
      </div>

      <input ref={fileInput} type="file" accept=".txt,.md,.markdown,.srt,.ass,.vtt,.lrc,text/plain,text/markdown" hidden onChange={event => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (!file) return
        // 同一文件在极短时间内重复触发 change 时只导入一次，避免产生重复项目。
        const key = `${file.name}|${file.size}|${file.lastModified}`
        if (lastImport.current === key) return
        lastImport.current = key
        window.setTimeout(() => { if (lastImport.current === key) lastImport.current = '' }, 1200)
        onImport(file)
      }} />
    </aside>
  )
}

function LanguagesMark() {
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 8 6 6" /><path d="m4 14 6-6 2-3" /><path d="M2 5h12" /><path d="M7 2h1" /><path d="m22 22-5-10-5 10" /><path d="M14 18h6" />
    </svg>
  )
}
