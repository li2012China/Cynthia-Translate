import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { desktopAPI } from '../lib/desktop'
import { lookupDictionary } from '../lib/dictionary'
import { setRemoteLanguages } from '../lib/languages'
import { bilingualText } from '../lib/document'
import { exportExtension, formatFromName, joinUnits, parseTimedFile, serializeTimedFile, splitUnits, type TimedMeta } from '../lib/timed'
import { createDefaultState, downloadText, exportBackup, loadInitialState, parseBackup, saveState } from '../lib/storage'
import { fetchUapiConfig, translateText } from '../lib/translator'
import { clearUapiDictionaryCache, lookupUapiWord, UapiLookupError, type UapiEntry } from '../lib/uapiDictionary'
import { APP_VERSION, checkGithubRelease, REPO_URL, type UpdateInfo } from '../lib/version'
import type { AppState, LangCode, Panel, Project } from '../lib/types'
import DictionaryPanel, { type DictTab } from './components/DictionaryPanel'
import EditorPanel from './components/EditorPanel'
import ProjectDialog, { type ProjectDialogState } from './components/ProjectDialog'
import ProjectsPanel from './components/ProjectsPanel'
import SettingsPage from './components/SettingsPage'
import type { ProjectAction } from './components/ProjectRow'
import TitleBar, { type TitleAction } from './components/TitleBar'

const desktopOrder = ['projects', 'editor', 'dictionary'] as const
type PanelId = (typeof desktopOrder)[number]
const mobileOrder: readonly Panel[] = ['editor', 'projects', 'dictionary']
const panelNames: Record<Panel, string> = { projects: '项目', editor: '工程', dictionary: '查词' }
// 两侧面板封顶，最大化时多余宽度全部给「工程」列拉伸。
const panelWidths: Record<Panel, string> = { projects: 'minmax(205px,360px)', editor: 'minmax(0,1fr)', dictionary: 'minmax(228px,400px)' }
const desktopQuery = '(min-width: 64rem)'

function subscribeToLayout(onChange: () => void) {
  const media = window.matchMedia(desktopQuery)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}
const isDesktopLayout = () => window.matchMedia(desktopQuery).matches

const shortLangMap: Record<string, string> = {
  auto: '自动', 'zh-CN': '中', zh: '中', 'zh-TW': '繁', en: '英', ja: '日', ko: '韩', fr: '法',
  de: '德', es: '西', ru: '俄', pt: '葡', it: '意', ar: '阿', nl: '荷', pl: '波', tr: '土',
  vi: '越', th: '泰', id: '印', sv: '瑞', uk: '乌',
}
const shortLang = (code: LangCode) => shortLangMap[code] ?? code

const engineName = (engine: AppState['settings']['engine']) => ({
  'uapi-text': 'UAPI 翻译', 'uapi-ai': 'UAPI AI', 'google-local': 'Google 离线包', custom: '自定义 AI',
}[engine] ?? engine)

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

export default function App() {
  const [state, setState] = useState<AppState>(() => createDefaultState())
  const [hydrated, setHydrated] = useState(false)
  const [aiConfig, setAiConfig] = useState<Awaited<ReturnType<typeof fetchUapiConfig>> | null>(null)
  const stateRef = useRef(state)
  stateRef.current = state

  const [activeId, setActiveId] = useState<string | null>(null)
  const activeIdRef = useRef<string | null>(null)
  activeIdRef.current = activeId
  const [showArchived, setShowArchived] = useState(false)
  const [dictMode, setDictMode] = useState<'normal' | 'expanded'>('normal')
  const [dictTab, setDictTab] = useState<DictTab>('lookup')
  const [query, setQuery] = useState('')
  const [projectDialog, setProjectDialog] = useState<ProjectDialogState | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [unitBusy, setUnitBusy] = useState<number | null>(null)
  const [notice, setNotice] = useState('')
  const [importError, setImportError] = useState('')
  const [onlineEntry, setOnlineEntry] = useState<UapiEntry | null>(null)
  const [onlineLoading, setOnlineLoading] = useState(false)
  const [onlineError, setOnlineError] = useState('')
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null)
  const onlineAbort = useRef<AbortController | null>(null)

  const desktop = useSyncExternalStore(subscribeToLayout, isDesktopLayout, () => true)
  const [customOrder, setCustomOrder] = useState<Panel[] | null>(null)
  const [dropTarget, setDropTarget] = useState<Panel | null>(null)
  const [layoutMessage, setLayoutMessage] = useState('')
  const panelOrder = customOrder ?? (desktop ? [...desktopOrder] : mobileOrder)

  const grid = useRef<HTMLDivElement>(null)
  const beforeSwap = useRef<Map<HTMLElement, DOMRect> | null>(null)
  const referenceAbort = useRef<AbortController | null>(null)

  const active = state.projects.find(project => project.id === activeId) ?? null
  const term = query.trim().toLowerCase().replace(/[.,!?;:，。！？；：]+$/, '')
  const matches = term ? lookupDictionary(term) : []
  const pairLabel = active ? `${shortLang(active.srcLang)} ⇄ ${shortLang(active.tgtLang)}` : '英 ⇄ 中'

  useEffect(() => {
    let alive = true
    void loadInitialState().then(loaded => {
      if (!alive) return
      setState(loaded)
      stateRef.current = loaded
      setHydrated(true)
    })
    return () => { alive = false }
  }, [])

  useEffect(() => { if (hydrated) saveState(state) }, [state, hydrated])

  useEffect(() => {
    let alive = true
    checkGithubRelease().then(info => {
      if (!alive || !info.updateAvailable) return
      setUpdateInfo(info)
      setNotice(`发现新版本 ${info.version}，可在设置「关于」中前往发行页更新`)
    }).catch(() => { /* 离线时静默跳过 */ })
    return () => { alive = false }
  }, [])

  useEffect(() => {
    let alive = true
    void fetchUapiConfig(stateRef.current.settings.uapiKey)
      .then(config => {
        if (!alive) return
        setAiConfig(config)
        if (config.languages) setRemoteLanguages(config.languages)
      })
      .catch(() => { /* 离线时继续使用内置语言列表 */ })
    return () => { alive = false }
  }, [])

  const handleMenuAction = useCallback((action: TitleAction | string) => {
    if (action === 'import') document.querySelector<HTMLInputElement>('aside[aria-label="项目"] input[type="file"]')?.click()
    else if (action === 'export') {
      if (activeId) exportActive()
      else setNotice('请先打开一个项目再导出')
    } else if (action === 'settings') setSettingsOpen(true)
    else if (action === 'data') void desktopAPI()?.openDataFolder()
    else if (action === 'packs') void desktopAPI()?.googleOpenFolder()
    else if (action === 'quit') void desktopAPI()?.quitApp()
  }, [activeId])

  useEffect(() => {
    const api = desktopAPI()
    if (!api) return
    return api.onMenu(handleMenuAction)
  }, [handleMenuAction])

  // 主进程快捷键缩放时把比例写回设置，重启后仍保留。
  useEffect(() => desktopAPI()?.onZoomChange(level => {
    setState(current => {
      if (current.settings.zoom === level) return current
      const next = { ...current, settings: { ...current.settings, zoom: level } }
      stateRef.current = next
      return next
    })
  }) ?? (() => {}), [])

  useEffect(() => {
    const word = query.trim()
    onlineAbort.current?.abort()
    onlineAbort.current = null
    setOnlineEntry(null)
    setOnlineLoading(false)
    setOnlineError('')
    if (!word) return

    const canLookupOnline = /^[A-Za-z]/.test(word)
    const timer = window.setTimeout(() => {
      setState(current => current.queryHistory[0] === word ? current : {
        ...current,
        queryHistory: [word, ...current.queryHistory.filter(item => item !== word)].slice(0, 20),
      })
      if (!canLookupOnline) return
      const controller = new AbortController()
      onlineAbort.current = controller
      setOnlineLoading(true)
      lookupUapiWord(word, { apiKey: stateRef.current.settings.uapiKey, signal: controller.signal })
        .then(({ entry }) => {
          if (!controller.signal.aborted) setOnlineEntry(entry)
        })
        .catch(error => {
          if (controller.signal.aborted || (error instanceof UapiLookupError && error.kind === 'unsupported')) return
          if (error instanceof UapiLookupError && error.kind === 'not-found') {
            setOnlineError('在线词典未收录该词，以下显示内置词典结果')
          } else {
            setOnlineError(error instanceof Error ? error.message : '在线词典暂不可用，已使用内置词典')
          }
        })
        .finally(() => {
          if (onlineAbort.current === controller) {
            onlineAbort.current = null
            setOnlineLoading(false)
          }
        })
    }, canLookupOnline ? 320 : 700)
    return () => {
      clearTimeout(timer)
      onlineAbort.current?.abort()
    }
  }, [query])

  const updateState = useCallback((updater: (current: AppState) => AppState) => {
    setState(current => {
      const next = updater(current)
      stateRef.current = next
      return next
    })
  }, [])

  const updateProject = useCallback((id: string, patch: Partial<Project>) => {
    updateState(current => ({
      ...current,
      projects: current.projects.map(project =>
        project.id === id ? { ...project, ...patch, updatedAt: Date.now() } : project,
      ),
    }))
  }, [updateState])

  const putCache = useCallback((key: string, value: string) => updateState(s => {
    if (s.cache[key] === value) return s
    const nextCache = { ...s.cache, [key]: value }
    const keys = Object.keys(nextCache)
    if (keys.length > 600) delete nextCache[keys[0]]
    return { ...s, cache: nextCache }
  }), [updateState])

  /** 对整篇文档生成机翻参考，绝不写入人工译文。 */
  const runReference = useCallback(async (projectId: string) => {
    const current = stateRef.current
    const project = current.projects.find(item => item.id === projectId)
    if (!project?.source.trim()) return

    referenceAbort.current?.abort()
    const controller = new AbortController()
    referenceAbort.current = controller
    setBusy(true)
    setNotice('')
    try {
      const result = await translateText(project.source, {
        source: project.srcLang,
        target: project.tgtLang,
        settings: current.settings,
        glossary: current.glossary,
        cache: current.cache,
        signal: controller.signal,
        onCacheEntry: putCache,
      })
      if (controller.signal.aborted) return
      updateProject(projectId, { reference: result.text })
      setNotice(`${result.warning ?? '已生成整篇机翻参考'} · 仅作参考，人工译文未改动`)
    } catch (error) {
      if (!controller.signal.aborted) setNotice(`机翻参考获取失败：${error instanceof Error ? error.message : '请检查网络或引擎设置'}`)
    } finally {
      if (referenceAbort.current === controller) {
        referenceAbort.current = null
        setBusy(false)
      }
    }
  }, [putCache, updateProject])

  /** 字幕/歌词：只为指定单条生成机翻参考，写入整篇 reference 的对应单元，不动人工译文。 */
  const runUnitReference = useCallback(async (projectId: string, index: number) => {
    const current = stateRef.current
    const project = current.projects.find(item => item.id === projectId)
    if (!project?.timed) return
    const meta = project.timed
    const sources = splitUnits(project.source, meta)
    const text = sources[index]?.trim()
    if (!text) return
    setUnitBusy(index)
    try {
      const result = await translateText(text, {
        source: project.srcLang,
        target: project.tgtLang,
        settings: current.settings,
        glossary: current.glossary,
        cache: current.cache,
        onCacheEntry: putCache,
      })
      const existing = splitUnits(project.reference ?? '', meta)
      const refs = Array.from({ length: Math.max(sources.length, existing.length) }, (_, i) => existing[i] ?? '')
      refs[index] = result.text
      updateProject(projectId, { reference: joinUnits(refs, meta) })
    } catch (error) {
      setNotice(`单句机翻参考获取失败：${error instanceof Error ? error.message : '请检查网络或引擎设置'}`)
    } finally {
      setUnitBusy(null)
    }
  }, [putCache, updateProject])

  const applyUnitReference = useCallback((projectId: string, index: number) => {
    const project = stateRef.current.projects.find(item => item.id === projectId)
    if (!project?.timed) return
    const meta = project.timed
    const refs = splitUnits(project.reference ?? '', meta)
    if (!refs[index]?.trim()) return
    const translations = splitUnits(project.translation, meta)
    translations[index] = refs[index]
    updateProject(projectId, { translation: joinUnits(translations, meta) })
  }, [updateProject])

  const clearUnitReference = useCallback((projectId: string, index: number) => {
    const project = stateRef.current.projects.find(item => item.id === projectId)
    if (!project?.timed) return
    const meta = project.timed
    const refs = splitUnits(project.reference ?? '', meta)
    if (!refs[index]) return
    refs[index] = ''
    updateProject(projectId, { reference: joinUnits(refs, meta) })
  }, [updateProject])

  function selectProject(id: string | null) {
    referenceAbort.current?.abort()
    setBusy(false)
    setUnitBusy(null)
    setActiveId(id)
    setQuery('')
    setImportError('')
    setNotice('')
  }

  function addProject(name: string, source = '', group: 'recent' | 'workspace' = 'recent', timed?: TimedMeta) {
    const timestamp = Date.now()
    const project: Project = {
      id: crypto.randomUUID(),
      name,
      source: source.replace(/\r\n?/g, '\n'),
      translation: '',
      timed,
      group,
      srcLang: 'en',
      tgtLang: 'zh-CN',
      createdAt: timestamp,
      updatedAt: timestamp,
    }
    updateState(current => ({ ...current, projects: [project, ...current.projects] }))
    selectProject(project.id)
    return project
  }

  function submitProjectDialog(name: string) {
    if (!projectDialog) return
    if (projectDialog.kind === 'create') {
      addProject(name)
    } else {
      const id = projectDialog.project.id
      updateState(current => ({
        ...current,
        projects: current.projects.map(item => {
          if (item.id !== id) return item
          if (projectDialog.kind === 'rename') return { ...item, name, updatedAt: Date.now() }
          return { ...item, archived: true }
        }),
      }))
    }
    setProjectDialog(null)
    requestAnimationFrame(() => document.getElementById('panel-tab-projects')?.focus({ preventScroll: true }))
  }

  function manageProject(action: ProjectAction, project: Project) {
    if (action === 'restore') {
      updateProject(project.id, { archived: false })
      setNotice(`已取消归档「${project.name}」`)
      return
    }
    if (action === 'delete') {
      updateState(current => ({ ...current, projects: current.projects.filter(item => item.id !== project.id) }))
      if (activeId === project.id) selectProject(null)
      setNotice(`已删除项目「${project.name}」`)
      return
    }
    setProjectDialog({ kind: action, project })
  }

  async function importProject(file: File) {
    try {
      const raw = await file.text()
      const format = formatFromName(file.name)
      const parsed = format === 'text' ? null : parseTimedFile(raw, format)
      const source = parsed ? parsed.source : raw
      addProject(file.name.replace(/\.[^.]+$/, '') || file.name, source, 'recent', parsed?.timed)
      setImportError('')
    } catch {
      setImportError('无法读取文件，请重试。')
    }
  }

  function swapPanels(panel: Panel, target: Panel | number) {
    const from = panelOrder.indexOf(panel)
    const to = typeof target === 'number' ? from + target : panelOrder.indexOf(target)
    if (to < 0 || to >= panelOrder.length || to === from) return
    const next = [...panelOrder]
    next[from] = panelOrder[to]
    next[to] = panel
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && grid.current) {
      beforeSwap.current = new Map(Array.from(grid.current.querySelectorAll<HTMLElement>('[data-panel]'), card => [card, card.getBoundingClientRect()]))
    }
    setCustomOrder(next)
    updateState(current => ({ ...current, panelOrder: next }))
    setLayoutMessage(`面板顺序：${next.map(id => panelNames[id]).join('、')}`)
    requestAnimationFrame(() => document.getElementById(`panel-tab-${panel}`)?.focus({ preventScroll: typeof target !== 'number' }))
  }

  useEffect(() => {
    const positions = beforeSwap.current
    beforeSwap.current = null
    if (!positions) return
    for (const [card, before] of positions) {
      card.getAnimations().find(animation => animation.id === 'panel-slide')?.cancel()
      const after = card.getBoundingClientRect()
      slideCard(card, before.left - after.left, before.top - after.top)
    }
  }, [customOrder])

  function lookupSelection(selection: string) {
    setQuery(selection)
    setDictTab('lookup')
  }

  function applyReference() {
    if (!active?.reference?.trim()) return
    updateProject(active.id, { translation: active.reference })
  }

  function clearReference() {
    if (!active) return
    updateProject(active.id, { reference: '' })
  }

  function currentExportProject(): Project | null {
    return stateRef.current.projects.find(item => item.id === activeIdRef.current) ?? null
  }

  function exportActive() {
    const project = currentExportProject()
    if (!project) return
    const safe = project.name.replace(/[\\/:*?"<>|]/g, '_') || 'translation'
    if (project.timed) {
      const filename = `${safe}.${exportExtension(project)}`
      downloadText(filename, serializeTimedFile(project, 'translation'))
      setNotice(`已导出译文 ${filename}`)
      return
    }
    const filename = `${safe}.txt`
    downloadText(filename, `${project.name}\n${'='.repeat(Math.max(8, project.name.length))}\n\n${project.translation}\n`)
    setNotice(`已导出译文 ${filename}`)
  }

  function exportBilingual() {
    const project = currentExportProject()
    if (!project) return
    const safe = project.name.replace(/[\\/:*?"<>|]/g, '_') || 'translation'
    const filename = project.timed ? `${safe}-对照.${exportExtension(project)}` : `${safe}-对照.txt`
    const content = project.timed ? serializeTimedFile(project, 'bilingual') : bilingualText(project)
    downloadText(filename, content)
    setNotice(`已导出对照稿 ${filename}`)
  }

  function copyTranslation() {
    if (!active?.translation) return
    void navigator.clipboard.writeText(active.translation).then(
      () => setNotice('人工译文已复制到剪贴板'),
      () => setNotice('复制失败，请手动选中译文复制'),
    )
  }

  function addGlossary(source: string, target: string) {
    updateState(current => {
      if (current.glossary.some(item => item.source.toLowerCase() === source.toLowerCase())) return current
      return { ...current, glossary: [{ id: crypto.randomUUID(), source, target }, ...current.glossary] }
    })
    setNotice(`术语「${source} → ${target}」已加入术语表，原文中将高亮提示`)
  }

  function importBackupFile(file: File) {
    void parseBackup(file).then(next => {
      updateState(() => next)
      setActiveId(null)
      setSettingsOpen(false)
      setNotice('备份已恢复')
    }).catch(error => {
      setNotice(`导入备份失败：${error instanceof Error ? error.message : '文件格式不正确'}`)
    })
  }

  const handleGlobalKeys = useCallback((event: KeyboardEvent) => {
    const mod = event.metaKey || event.ctrlKey
    if (!mod) return
    const key = event.key.toLowerCase()
    if (key === 'enter' && activeId) {
      event.preventDefault()
      void runReference(activeId)
    } else if (key === 'q') {
      const selection = window.getSelection()?.toString().trim()
      if (selection && selection.length <= 80) {
        event.preventDefault()
        setQuery(selection)
        setDictTab('lookup')
      }
    } else if (key === 'k') {
      event.preventDefault()
      setDictTab('lookup')
      requestAnimationFrame(() => document.querySelector<HTMLInputElement>('#dictionary-content input[type="search"]')?.focus())
    } else if (key === 'n') {
      event.preventDefault()
      setProjectDialog({ kind: 'create' })
    } else if (key === 's') {
      const project = stateRef.current.projects.find(item => item.id === activeId)
      if (project?.source.trim() || project?.translation.trim()) {
        event.preventDefault()
        exportBilingual()
      }
    }
  }, [activeId, runReference])

  useEffect(() => {
    window.addEventListener('keydown', handleGlobalKeys)
    return () => window.removeEventListener('keydown', handleGlobalKeys)
  }, [handleGlobalKeys])

  const panels = {
    projects: (
      <ProjectsPanel
        projects={state.projects}
        activeId={activeId}
        showArchived={showArchived}
        dropTarget={dropTarget}
        desktopOrder={desktopOrder}
        onFocusList={() => document.querySelector<HTMLElement>('#project-list button')?.focus({ preventScroll: true })}
        onToggleArchived={() => setShowArchived(value => !value)}
        onSelect={selectProject}
        onNew={() => setProjectDialog({ kind: 'create' })}
        onImport={importProject}
        onAction={manageProject}
        onOpenSettings={() => setSettingsOpen(true)}
        onHoverPanel={setDropTarget}
        onSwap={swapPanels}
      />
    ),
    editor: (
      <EditorPanel
        active={active}
        dropTarget={dropTarget}
        desktopOrder={desktopOrder}
        busy={busy}
        unitBusy={unitBusy}
        notice={notice}
        importError={importError}
        engineLabel={engineName(state.settings.engine)}
        settings={state.settings}
        glossary={state.glossary}
        onChangeDocument={patch => active && updateProject(active.id, patch)}
        onLookupSelection={lookupSelection}
        onReference={() => active && void runReference(active.id)}
        onApplyReference={applyReference}
        onClearReference={clearReference}
        onUnitReference={(index) => active && void runUnitReference(active.id, index)}
        onApplyUnitReference={(index) => active && applyUnitReference(active.id, index)}
        onClearUnitReference={(index) => active && clearUnitReference(active.id, index)}
        onAddGlossary={addGlossary}
        onUpdateLangs={(srcLang, tgtLang) => active && updateProject(active.id, { srcLang, tgtLang })}
        onCopy={copyTranslation}
        onExport={exportActive}
        onExportBilingual={exportBilingual}
        onNew={() => setProjectDialog({ kind: 'create' })}
        onImportClick={() => document.querySelector<HTMLInputElement>('aside[aria-label="项目"] input[type="file"]')?.click()}
        onReturnHome={() => selectProject(null)}
        onHoverPanel={setDropTarget}
        onSwap={swapPanels}
      />
    ),
    dictionary: (
      <DictionaryPanel
        dictMode={dictMode}
        dictTab={dictTab}
        query={query}
        matches={matches}
        onlineEntry={onlineEntry}
        onlineLoading={onlineLoading}
        onlineError={onlineError}
        glossary={state.glossary}
        history={state.queryHistory}
        pairLabel={pairLabel}
        engineLabel={engineName(state.settings.engine)}
        nativeFrame={state.settings.nativeFrame}
        dropTarget={dropTarget}
        desktopOrder={desktopOrder}
        onTabClick={() => {
          setDictTab('lookup')
          requestAnimationFrame(() => document.querySelector<HTMLInputElement>('#dictionary-content input[type="search"]')?.focus())
        }}
        onChangeTab={setDictTab}
        onToggleExpand={() => setDictMode(mode => mode === 'expanded' ? 'normal' : 'expanded')}
        onQueryChange={setQuery}
        onAddGlossary={addGlossary}
        onRemoveGlossary={id => updateState(current => ({ ...current, glossary: current.glossary.filter(item => item.id !== id) }))}
        onClearHistory={() => updateState(current => ({ ...current, queryHistory: [] }))}
        onHoverPanel={setDropTarget}
        onSwap={swapPanels}
      />
    ),
  }

  return (
    <div
      lang="zh-CN"
      className="liquid-ambient h-dvh overflow-y-auto overflow-x-hidden bg-[#e9eeff] text-[#182440] [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-indigo-700"
    >
      <p id="panel-reorder-help" className="sr-only">拖到另一个面板即可换位，也可以按方向键调换相邻面板。</p>
      <p role="status" className="sr-only">{layoutMessage}</p>

      {!state.settings.nativeFrame && <TitleBar onAction={handleMenuAction} />}

      {settingsOpen ? (
        <SettingsPage
          settings={state.settings}
          engineLabel={engineName(state.settings.engine)}
          aiConfig={aiConfig}
          nativeFrame={state.settings.nativeFrame}
          version={APP_VERSION}
          repoUrl={REPO_URL}
          updateInfo={updateInfo}
          onCheckUpdate={() => checkGithubRelease().then(info => { setUpdateInfo(info); return info })}
          onClose={() => setSettingsOpen(false)}
          onChange={settings => updateState(current => ({ ...current, settings }))}
          onExportBackup={() => exportBackup(stateRef.current)}
          onImportBackup={importBackupFile}
          onClearCache={() => { updateState(current => ({ ...current, cache: {} })); setNotice('参考翻译缓存已清空') }}
          onClearDictionaryCache={() => { clearUapiDictionaryCache(); setNotice('在线词典缓存已清空，下次查词将重新向 UAPI 请求') }}
          onResetAll={() => { updateState(() => createDefaultState()); setActiveId(null); setSettingsOpen(false); setNotice('已恢复示例数据') }}
        />
      ) : (
        <div
          ref={grid}
          className={`mx-auto grid h-dvh w-[calc(100%-24px)] grid-cols-1 gap-4 pb-4 max-lg:h-auto max-lg:min-h-dvh sm:w-[calc(100%-48px)] lg:[grid-template-columns:var(--panel-columns)] ${state.settings.nativeFrame ? 'pt-4' : 'pt-[62px]'}`}
          style={{ '--panel-columns': panelOrder.map(id => panelWidths[id]).join(' ') } as CSSProperties}
        >
          {panelOrder.map(id => (
            <div key={id} className={`grid min-h-0 min-w-0 rounded-[26px] data-[lift-slot=true]:outline-2 data-[lift-slot=true]:outline-dashed data-[lift-slot=true]:outline-offset-[-3px] data-[lift-slot=true]:outline-indigo-400/70 ${id === 'dictionary' && dictMode === 'expanded' ? 'min-h-80' : ''}`}>
              {panels[id as PanelId]}
            </div>
          ))}
        </div>
      )}

      <ProjectDialog dialog={projectDialog} onClose={() => setProjectDialog(null)} onSubmit={submitProjectDialog} />
    </div>
  )
}
