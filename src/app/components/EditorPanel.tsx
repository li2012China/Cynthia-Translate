import { useState, type MouseEvent } from 'react'
import { ArrowLeftRight, ArrowUpRight, CheckCircle2, Copy, Download, FilePlus2, FileText, FolderOpen, Loader2, Sparkles } from 'lucide-react'
import { languages } from '../../lib/languages'
import type { GlossaryEntry, LangCode, Panel, Project, Settings } from '../../lib/types'
import { pillButton, panelStyle } from '../styles'
import DocumentEditor from './DocumentEditor'
import ReferencePopover from './ReferencePopover'
import SubtitleEditor from './SubtitleEditor'
import StudioMark from './StudioMark'
import Tab from './Tab'

interface EditorPanelProps {
  active: Project | null
  dropTarget: Panel | null
  desktopOrder: readonly Panel[]
  busy: boolean
  unitBusy: number | null
  notice: string
  importError: string
  engineLabel: string
  settings: Settings
  glossary: GlossaryEntry[]
  onChangeDocument: (patch: Partial<Pick<Project, 'source' | 'translation'>>) => void
  onLookupSelection: (term: string) => void
  onReference: () => void
  onApplyReference: () => void
  onClearReference: () => void
  onUnitReference: (index: number) => void
  onApplyUnitReference: (index: number) => void
  onClearUnitReference: (index: number) => void
  onAddGlossary: (source: string, target: string) => void
  onUpdateLangs: (srcLang: LangCode, tgtLang: LangCode) => void
  onCopy: () => void
  onExport: () => void
  onExportBilingual: () => void
  onNew: () => void
  onImportClick: () => void
  onReturnHome: () => void
  onHoverPanel: (target: Panel | null) => void
  onSwap: (panel: Panel, target: Panel | number) => void
}

export default function EditorPanel({
  active,
  dropTarget,
  desktopOrder,
  busy,
  unitBusy,
  notice,
  importError,
  engineLabel,
  settings,
  glossary,
  onChangeDocument,
  onLookupSelection,
  onReference,
  onApplyReference,
  onClearReference,
  onUnitReference,
  onApplyUnitReference,
  onClearUnitReference,
  onAddGlossary,
  onUpdateLangs,
  onCopy,
  onExport,
  onExportBilingual,
  onNew,
  onImportClick,
  onReturnHome,
  onHoverPanel,
  onSwap,
}: EditorPanelProps) {
  const [refAnchor, setRefAnchor] = useState<DOMRect | null>(null)

  /** 参考结果从按钮左侧伸出；首次点击时按需生成整篇参考。 */
  function toggleReference(event: MouseEvent<HTMLButtonElement>) {
    if (refAnchor) { setRefAnchor(null); return }
    // currentTarget 在合成事件结束后会被 React 置空，必须先同步取出。
    setRefAnchor(event.currentTarget.getBoundingClientRect())
    if (!active?.reference?.trim()) onReference()
  }

  const hasContent = Boolean(active?.source.trim() || active?.translation.trim())
  const showRef = Boolean(settings.showReference && refAnchor && !busy && active?.reference?.trim())
  // 只有失败/提醒类消息才占一行，常规成功提示不再显示。
  const isWarning = /失败|不可用|请先|无法|新版本/.test(notice)

  return (
    <main className={`${panelStyle} relative flex min-h-[520px] flex-col`} aria-label="工程" data-panel="editor" data-drop-target={dropTarget === 'editor'}>
      <div className="flex flex-wrap items-center gap-2">
        <Tab panel="editor" onClick={onReturnHome} onHoverPanel={onHoverPanel} onSwap={onSwap} desktopOrder={desktopOrder}>工程</Tab>
        {active && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={onCopy} disabled={!active.translation.trim()} className={pillButton}><Copy aria-hidden="true" size={14} />复制译文</button>
            <button type="button" onClick={onExportBilingual} disabled={!hasContent} className={pillButton}><FileText aria-hidden="true" size={14} />导出对照</button>
            <button type="button" onClick={onExport} disabled={!active.translation.trim()} className={pillButton}><Download aria-hidden="true" size={14} />仅导出译文</button>
          </div>
        )}
      </div>
      {importError && <p role="alert" className="mt-4 text-center text-sm font-semibold text-red-800">{importError}</p>}

      {active ? (
        <section className="flex min-h-0 flex-1 flex-col gap-3 py-5 md:px-1">
          <h1 className="w-full min-w-0 text-2xl font-bold break-words xl:text-3xl">{active.name}</h1>

          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white bg-white/55 p-2.5">
            <select
              aria-label="源语言"
              value={active.srcLang}
              onChange={event => onUpdateLangs(event.target.value as LangCode, active.tgtLang)}
              className="min-h-9 max-w-[140px] rounded-full border border-white/95 bg-white/80 px-3 text-xs font-bold text-[#354360] outline-none"
            >
              {languages.map(lang => <option key={lang.code} value={lang.code}>{lang.name}</option>)}
            </select>
            <button
              type="button"
              title="交换源语言与目标语言"
              aria-label="交换源语言与目标语言"
              onClick={() => onUpdateLangs(active.tgtLang, active.srcLang === 'auto' ? 'en' : active.srcLang)}
              className="grid size-9 shrink-0 place-items-center rounded-full border border-white/95 bg-white/80 text-[#505da3] hover:bg-white"
            >
              <ArrowLeftRight aria-hidden="true" size={15} />
            </button>
            <select
              aria-label="目标语言"
              value={active.tgtLang}
              onChange={event => onUpdateLangs(active.srcLang, event.target.value as LangCode)}
              className="min-h-9 max-w-[140px] rounded-full border border-white/95 bg-white/80 px-3 text-xs font-bold text-[#354360] outline-none"
            >
              {languages.filter(lang => lang.code !== 'auto').map(lang => <option key={lang.code} value={lang.code}>{lang.name}</option>)}
            </select>
            <span className="ml-auto hidden rounded-full border border-white bg-white/70 px-2.5 py-1 text-[11px] font-bold text-[#5a6490] sm:inline-flex" title="仅用于按需生成参考，不自动写入译文">参考引擎：{engineLabel}</span>
            {!active.timed && (
              <button
                type="button"
                onClick={toggleReference}
                disabled={busy || !active.source.trim()}
                title="只为整篇文档生成机翻参考，绝不覆盖人工译文"
                aria-expanded={Boolean(refAnchor)}
                className={pillButton}
              >
                {busy ? <Loader2 aria-hidden="true" size={14} className="animate-spin" /> : <Sparkles aria-hidden="true" size={14} />}
                {busy ? '生成参考中…' : '机翻参考'}
              </button>
            )}
          </div>

          {notice && isWarning && (
            <p role="status" className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs font-semibold text-amber-900">
              <CheckCircle2 aria-hidden="true" size={14} className="shrink-0" />{notice}
            </p>
          )}

          {active.timed ? (
            <SubtitleEditor
              project={active}
              glossary={glossary}
              highlightTerms={settings.highlightTerms}
              lookupOnSelect={settings.lookupOnSelect}
              uapiKey={settings.uapiKey}
              unitBusy={unitBusy}
              showReference={settings.showReference}
              onChange={onChangeDocument}
              onLookup={onLookupSelection}
              onAddGlossary={onAddGlossary}
              onUnitReference={onUnitReference}
              onApplyUnitReference={onApplyUnitReference}
              onClearUnitReference={onClearUnitReference}
            />
          ) : (
            <DocumentEditor
              project={active}
              glossary={glossary}
              highlightTerms={settings.highlightTerms}
              lookupOnSelect={settings.lookupOnSelect}
              uapiKey={settings.uapiKey}
              onChange={onChangeDocument}
              onLookup={onLookupSelection}
              onAddGlossary={onAddGlossary}
            />
          )}
        </section>
      ) : (
        <section className="grid min-h-0 flex-1 place-content-center justify-items-center gap-4 overflow-y-auto px-1 py-5 text-center sm:gap-5 sm:px-3 sm:py-8">
          <StudioMark />
          <div className="min-w-0">
            <h1 className="text-[clamp(1.7rem,4.25vw,4rem)] leading-[1.18] font-bold tracking-[-0.055em]">信达雅 <span className="text-[#5753b5]">·</span> 整点啥</h1>
            <p lang="en" className="mt-2 text-lg font-semibold tracking-tight text-[#4e597a]">Cynthia Translate</p>
          </div>
          <div className="mt-2 grid w-full max-w-[520px] grid-cols-1 gap-3 min-[430px]:grid-cols-2">
            {[
              { label: '新建一个项目', detail: '从空白文档开始对照翻译', Icon: FilePlus2, color: 'bg-[#e7e4ff] text-[#473caf]', action: onNew },
              { label: '打开一个项目', detail: '导入 TXT、字幕或歌词文件', Icon: FolderOpen, color: 'bg-[#dceeff] text-[#205694]', action: onImportClick },
            ].map(({ label, detail, Icon, color, action }) => (
              <button type="button" key={label} onClick={action} className="liquid-sheen liquid-press group relative grid min-w-0 justify-items-start gap-3 rounded-[20px] border border-white bg-white/65 p-3.5 text-left shadow-[inset_0_1px_2px_white,0_5px_15px_#394c8214] hover:bg-white sm:p-4">
                <span className={`grid size-11 place-items-center rounded-[14px] ${color}`}><Icon aria-hidden="true" size={23} strokeWidth={1.7} /></span>
                <ArrowUpRight aria-hidden="true" className="absolute top-4 right-4 size-4 text-[#4d5c78] group-hover:text-indigo-700" />
                <span className="min-w-0"><span className="block text-sm font-bold sm:text-base">{label}</span><span className="mt-1 block text-sm leading-snug text-[#4d5c78]">{detail}</span></span>
              </button>
            ))}
          </div>
        </section>
      )}

      {showRef && refAnchor && active?.reference && (
        <ReferencePopover
          key={active.reference}
          text={active.reference}
          anchor={refAnchor}
          onApply={() => { onApplyReference(); setRefAnchor(null) }}
          onClear={() => { onClearReference(); setRefAnchor(null) }}
          onClose={() => setRefAnchor(null)}
        />
      )}
    </main>
  )
}
