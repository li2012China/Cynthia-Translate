import { useEffect, useRef, useState, type FormEvent } from 'react'
import { BookOpen, CircleHelp, Clock3, History, Loader2, Maximize2, Minimize2, Plus, Search, Trash2 } from 'lucide-react'
import type { DictionaryEntry } from '../../lib/dictionary'
import type { UapiEntry } from '../../lib/uapiDictionary'
import type { GlossaryEntry, Panel } from '../../lib/types'
import { fieldStyle, panelStyle, pillButton } from '../styles'
import OnlineEntryCard from './OnlineEntryCard'
import Tab from './Tab'

export type DictTab = 'lookup' | 'glossary' | 'history'

interface DictionaryPanelProps {
  dictMode: 'normal' | 'expanded'
  dictTab: DictTab
  query: string
  matches: DictionaryEntry[]
  onlineEntry: UapiEntry | null
  onlineLoading: boolean
  onlineError: string
  glossary: GlossaryEntry[]
  history: string[]
  pairLabel: string
  engineLabel: string
  nativeFrame: boolean
  dropTarget: Panel | null
  desktopOrder: readonly Panel[]
  onTabClick: () => void
  onChangeTab: (tab: DictTab) => void
  onToggleExpand: () => void
  onQueryChange: (value: string) => void
  onAddGlossary: (source: string, target: string) => void
  onRemoveGlossary: (id: string) => void
  onClearHistory: () => void
  onHoverPanel: (target: Panel | null) => void
  onSwap: (panel: Panel, target: Panel | number) => void
}

export default function DictionaryPanel({
  dictMode,
  dictTab,
  query,
  matches,
  onlineEntry,
  onlineLoading,
  onlineError,
  glossary,
  history,
  pairLabel,
  engineLabel,
  nativeFrame,
  dropTarget,
  desktopOrder,
  onTabClick,
  onChangeTab,
  onToggleExpand,
  onQueryChange,
  onAddGlossary,
  onRemoveGlossary,
  onClearHistory,
  onHoverPanel,
  onSwap,
}: DictionaryPanelProps) {
  const search = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState(query)
  const [termSource, setTermSource] = useState('')
  const [termTarget, setTermTarget] = useState('')
  const [targetDrafts, setTargetDrafts] = useState<Record<string, string>>({})
  const [collapsing, setCollapsing] = useState(false)
  const previousMode = useRef(dictMode)

  // 外部触发（划词、历史记录、相关词条）提交了新的查询词时，同步回输入框草稿。
  useEffect(() => { setDraft(query) }, [query])

  // 从放大态还原时播放回落动画，避免瞬间跳变。
  useEffect(() => {
    const wasExpanded = previousMode.current === 'expanded'
    previousMode.current = dictMode
    if (!wasExpanded || dictMode === 'expanded' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setCollapsing(true)
    const timer = window.setTimeout(() => setCollapsing(false), 300)
    return () => clearTimeout(timer)
  }, [dictMode])

  const focusSearch = () => {
    onChangeTab('lookup')
    requestAnimationFrame(() => search.current?.focus())
  }

  /** 只有点击输入框右侧搜索按钮（或回车）才真正提交查询，输入过程中不查询。 */
  function submitSearch(event: FormEvent) {
    event.preventDefault()
    onQueryChange(draft.trim())
  }

  function submitTerm(event: FormEvent) {
    event.preventDefault()
    if (!termSource.trim() || !termTarget.trim()) return
    onAddGlossary(termSource.trim(), termTarget.trim())
    setTermSource('')
    setTermTarget('')
  }

  return (
    <aside
      aria-label="查词"
      data-panel="dictionary"
      data-drop-target={dropTarget === 'dictionary'}
      className={`${panelStyle} flex flex-col ${dictMode === 'expanded' ? `cynthia-panel-expand fixed inset-x-3 ${nativeFrame ? 'top-4' : 'top-[62px]'} bottom-4 z-30 overflow-y-auto bg-[#eef2ff]/95! shadow-[0_0_0_100vmax_#3f4b713c]! sm:inset-x-6` : `${collapsing ? 'cynthia-panel-collapse ' : ''}relative min-h-0`}`}
    >
      <Tab panel="dictionary" controls="dictionary-content" expanded reorderable={dictMode !== 'expanded'} onClick={onTabClick} onHoverPanel={onHoverPanel} onSwap={onSwap} desktopOrder={desktopOrder}>查词</Tab>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold tracking-tight">查词与术语</h2>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full border border-white bg-white/70 px-2.5 py-1 text-xs font-bold text-[#454f8d]" title={`当前语种：${pairLabel} · 参考引擎：${engineLabel}`}>{pairLabel}</span>
          <button
            type="button"
            className="grid size-8 place-items-center rounded-full border border-white bg-white/70 text-[#4d5c78] hover:bg-white"
            aria-label={dictMode === 'expanded' ? '还原查词面板' : '放大查词面板'}
            aria-pressed={dictMode === 'expanded'}
            title={dictMode === 'expanded' ? '还原查词面板' : '放大查词面板（仅面板，不影响窗口）'}
            onClick={onToggleExpand}
          >{dictMode === 'expanded' ? <Minimize2 aria-hidden="true" size={14} /> : <Maximize2 aria-hidden="true" size={14} />}</button>
        </div>
      </div>

      <div id="dictionary-content" className="mt-4 flex flex-1 flex-col">
          <div className="flex gap-1 rounded-2xl border border-white bg-white/45 p-1">
            {([
              ['lookup', '查词', BookOpen],
              ['glossary', `术语${glossary.length ? ` ${glossary.length}` : ''}`, Plus],
              ['history', '历史', History],
            ] as const).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTab(id)}
                aria-pressed={dictTab === id}
                className={`flex min-h-9 flex-1 items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-bold whitespace-nowrap xl:text-xs ${dictTab === id ? 'bg-white text-indigo-900 shadow-sm' : 'text-[#4d5c78] hover:bg-white/70'}`}
              >
                <Icon aria-hidden="true" size={13} className="shrink-0" />{label}
              </button>
            ))}
          </div>

          {dictTab === 'lookup' && (
            <>
              <form role="search" onSubmit={submitSearch} className="relative mt-3">
                <input
                  ref={search}
                  type="search"
                  aria-label="搜索单词"
                  placeholder="搜索单词或中文释义…"
                  value={draft}
                  onChange={event => setDraft(event.target.value)}
                  className={`${fieldStyle} min-h-11 w-full min-w-0 py-2 pr-12 pl-3.5 text-sm`}
                />
                <button
                  type="submit"
                  aria-label="搜索"
                  title="搜索"
                  className="liquid-press absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-full border border-white/95 bg-indigo-700 text-white shadow-[0_3px_10px_#4f46e533] hover:bg-indigo-800"
                >
                  <Search aria-hidden="true" size={15} />
                </button>
              </form>
              {!query.trim() ? (
                <div className="grid flex-1 place-content-center justify-items-center gap-3 px-1 py-9 text-center">
                  <span className="grid size-[68px] place-items-center rounded-[22px] border border-white bg-[linear-gradient(145deg,#fff,#e3e8ff)] text-[#5054a6] shadow-[inset_0_1px_2px_white,0_6px_18px_#6261a92b]"><BookOpen aria-hidden="true" size={28} strokeWidth={1.65} /></span>
                  <p className="text-base font-bold">查找词汇</p>
                </div>
              ) : (
                <div aria-live="polite" className="flex-1 space-y-4 overflow-y-auto px-2 py-4 select-text">
                  {onlineLoading && (
                    <div className="flex items-center gap-2 rounded-xl border border-white bg-white/70 px-3 py-2.5 text-xs font-semibold text-[#4d5c78]">
                      <Loader2 aria-hidden="true" size={14} className="animate-spin text-indigo-700" />
                      正在通过 UAPI 查询「{query.trim()}」…
                    </div>
                  )}
                  {onlineError && !onlineLoading && (
                    <p className="rounded-xl bg-amber-50/90 px-3 py-2 text-xs text-amber-900">{onlineError}</p>
                  )}
                  {onlineEntry ? (
                    <>
                      <OnlineEntryCard entry={onlineEntry} glossary={glossary} onAddGlossary={onAddGlossary} />
                      {matches.some(item => item.word.toLowerCase() !== onlineEntry.word.toLowerCase()) && (
                        <div className="border-t border-[#8497ba]/30 pt-3">
                          <h4 className="text-[11px] font-bold tracking-wider text-[#6b7799]">相关词条 · 内置词典</h4>
                          <ul className="mt-1.5 space-y-1.5">
                            {matches.filter(item => item.word.toLowerCase() !== onlineEntry.word.toLowerCase()).slice(0, 6).map(entry => (
                              <li key={entry.word} className="text-xs leading-relaxed">
                                <button type="button" onClick={() => onQueryChange(entry.word)} className="font-bold text-indigo-900 hover:underline">{entry.word}</button>
                                <span className="ml-1.5 text-[#4d5c78]">{entry.meaning}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  ) : matches.length ? (
                    <>
                      <h3 className="text-sm font-semibold text-[#4d5c78]">内置词典 · {matches.length} 条结果</h3>
                      <dl className="space-y-3">
                        {matches.map(entry => {
                          const suggested = entry.meaning.split('；')[0].split(';')[0].trim()
                          const target = targetDrafts[entry.word] ?? suggested
                          const inTerms = glossary.some(item => item.source.toLowerCase() === entry.word.toLowerCase())
                          return (
                            <div key={entry.word} className="group border-b border-[#8497ba]/35 pb-3">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <dt lang="en" className="text-xl font-bold break-words">{entry.word}</dt>
                                  {(entry.phonetic || entry.pos) && <p className="mt-0.5 text-xs font-medium text-[#5d6a83]">{[entry.phonetic, entry.pos].filter(Boolean).join(' · ')}</p>}
                                </div>
                                {inTerms && <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">已收录</span>}
                              </div>
                              <dd className="mt-1 text-base">{entry.meaning}</dd>
                              {!inTerms && (
                                <div className="mt-2 flex items-center gap-1.5">
                                  <input
                                    aria-label={`${entry.word} 的固定译法`}
                                    value={target}
                                    onChange={event => setTargetDrafts(current => ({ ...current, [entry.word]: event.target.value }))}
                                    className={`${fieldStyle} min-h-8 min-w-0 flex-1 rounded-xl px-2 text-xs`}
                                  />
                                  <button
                                    type="button"
                                    title="加入术语表，原文中高亮并提示固定译法"
                                    onClick={() => onAddGlossary(entry.word, target)}
                                    disabled={!target.trim()}
                                    className={pillButton + ' min-h-8 px-2.5'}
                                  ><Plus aria-hidden="true" size={13} />术语</button>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </dl>
                    </>
                  ) : !onlineLoading ? (
                    <p className="text-base break-words">未找到「{query.trim()}」。试试 hello、world 或 你好，也可以在「术语」页手动添加术语对照。</p>
                  ) : null}
                </div>
              )}
            </>
          )}

          {dictTab === 'glossary' && (
            <div className="flex-1 space-y-4 overflow-y-auto px-1 py-4">
              <form onSubmit={submitTerm} className="grid gap-2 rounded-2xl border border-white bg-white/55 p-3">
                <p className="text-xs font-semibold text-[#4d5c78]">维护你的术语表：原文中出现时自动高亮，保证前后译法一致</p>
                <div className="grid grid-cols-2 gap-2">
                  <input value={termSource} onChange={event => setTermSource(event.target.value)} placeholder="原文术语" aria-label="原文术语" className={`${fieldStyle} min-h-10 px-3 text-xs`} />
                  <input value={termTarget} onChange={event => setTermTarget(event.target.value)} placeholder="固定译法" aria-label="固定译法" className={`${fieldStyle} min-h-10 px-3 text-xs`} />
                </div>
                <button type="submit" disabled={!termSource.trim() || !termTarget.trim()} className={pillButton + ' self-end'}><Plus aria-hidden="true" size={14} />加入术语表</button>
              </form>
              {glossary.length ? <ul className="space-y-2">
                {glossary.map(entry => (
                  <li key={entry.id} className="flex items-center justify-between gap-2 rounded-xl border border-white bg-white/65 px-3 py-2">
                    <div className="min-w-0"><span className="text-sm font-bold break-words">{entry.source}</span><span className="mx-2 text-[#7c88a3]">→</span><span className="text-sm break-words">{entry.target}</span></div>
                    <button type="button" aria-label={`删除术语 ${entry.source}`} onClick={() => onRemoveGlossary(entry.id)} className="grid size-8 shrink-0 place-items-center rounded-full text-[#6c7892] hover:bg-rose-100 hover:text-rose-800"><Trash2 aria-hidden="true" size={15} /></button>
                  </li>
                ))}
              </ul> : <p className="px-2 py-6 text-center text-sm text-[#4d5c78]">还没有自定义术语，可在上方添加或在查词结果中点「术语」。</p>}
            </div>
          )}

          {dictTab === 'history' && (
            <div className="flex-1 space-y-2 overflow-y-auto px-1 py-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#4d5c78]">最近查询</h3>
                {history.length > 0 && <button type="button" onClick={onClearHistory} className="text-xs font-bold text-indigo-800 hover:underline">清空</button>}
              </div>
              {history.length ? <ul className="space-y-1.5">
                {history.map(word => (
                  <li key={word}>
                    <button type="button" onClick={() => { onQueryChange(word); onChangeTab('lookup') }} className="flex min-h-10 w-full items-center gap-2 rounded-xl border border-white bg-white/60 px-3 text-left text-sm font-medium hover:bg-white">
                      <Clock3 aria-hidden="true" size={14} className="text-[#5d6a83]" />{word}
                    </button>
                  </li>
                ))}
              </ul> : <p className="px-2 py-6 text-center text-sm text-[#4d5c78]">暂无查询记录。</p>}
            </div>
          )}

          <div className="mt-auto flex items-start gap-2 rounded-2xl border border-white bg-white/50 p-3 text-sm leading-relaxed text-[#435379]">
            <CircleHelp aria-hidden="true" size={16} className="mt-[3px] shrink-0" />
            <p>试试 <button type="button" className="-my-2 inline-flex min-h-11 items-center rounded px-1 font-bold text-indigo-800 underline underline-offset-2" onClick={() => { setDraft('hello'); onQueryChange('hello'); focusSearch() }}>hello</button> 查询释义，或按 Ctrl/⌘ + Q 查询选中词。</p>
          </div>
        </div>
    </aside>
  )
}
