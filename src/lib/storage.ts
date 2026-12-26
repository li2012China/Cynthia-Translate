import { desktopAPI } from './desktop'
import { normalizeProject, type LegacyProject } from './document'
import type { AppState, Project, Settings } from './types'

const STORAGE_KEY = 'cynthia.translate.state.v6'

export const defaultSettings: Settings = {
  engine: 'uapi-text',
  uapiKey: '',
  uapiStyle: 'professional',
  uapiContext: 'general',
  uapiPreserveFormat: true,
  customBaseUrl: 'https://api.openai.com/v1',
  customApiKey: '',
  customModel: 'gpt-4o-mini',
  lookupOnSelect: true,
  highlightTerms: true,
  showReference: true,
  developerMode: false,
  offlineModels: true,
  nativeFrame: false,
  devTools: false,
  zoom: 0,
}

const demoSource = [
  'The old bookshop stood at the corner of a quiet street, its windows fogged by the rain. Inside, every shelf carried the faint smell of paper and time.',
  'Mira had worked there for eleven years. She knew which volumes travellers would reach for, and which ones would wait patiently for the right reader.',
  'One afternoon a letter arrived with no name on the envelope. It held a single sentence: "Translate this, and the story will find its way home."',
  'She read it twice, then set it beside the lamp. Some words are bridges; others are doors. A careful translator knows when to build and when to open.',
  'By evening the rain had stopped, and the city sounded newly washed. Mira opened the first page and began to write.',
].join('\n\n')

const demoTranslation = [
  '旧书店立在安静街角，窗玻璃被雨水蒙上一层雾。店里每一排书架都带着纸页与时光的淡淡气味。',
  '米拉在这里工作了十一年。她知道旅人会伸手取哪一本，也知道哪一本会静静等待合适的读者。',
].join('\n\n')

const samples = [
  { source: 'Language is a bridge between cultures.', translation: '语言是文化之间的桥梁。' },
  { source: 'Every word tells a story.', translation: '每一个词都讲述着一个故事。' },
  { source: 'The moon shines over the quiet city.', translation: '' },
  { source: 'Welcome to the library.', translation: '' },
]

function makeProject(id: string, name: string, group: 'recent' | 'workspace', source: string, translation: string, index: number): Project {
  const timestamp = Date.now() - (20 - index) * 1000
  return {
    id,
    name,
    source,
    translation,
    group,
    srcLang: 'en',
    tgtLang: 'zh-CN',
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}

export function createDefaultState(): AppState {
  const now = Date.now()
  const first: Project = {
    ...makeProject('example-0', '示例项目1', 'recent', demoSource, demoTranslation, 0),
    createdAt: now - 10000,
    updatedAt: now - 10000,
  }
  const rest: Project[] = samples.slice(0, 3).map((_, index) =>
    makeProject(`example-${index + 1}`, `示例项目${index + 2}`, 'recent', samples[index + 1].source, samples[index + 1].translation, index + 1),
  )
  const workspaces: Project[] = samples.slice(0, 4).map((_, index) =>
    makeProject(`workspace-${index}`, `实例工作区${index + 1}`, 'workspace', samples[index].source, '', index),
  )

  return {
    version: 6,
    projects: [first, ...rest, ...workspaces],
    glossary: [],
    settings: { ...defaultSettings },
    queryHistory: [],
    panelOrder: ['projects', 'editor', 'dictionary'],
    cache: {},
  }
}

function migrate(parsed: Partial<AppState>, defaults: AppState): AppState {
  const rawProjects = Array.isArray(parsed.projects) ? parsed.projects : defaults.projects
  // v4 及以前的逐句片段在这里合并回整篇文档，内容与人工译文都保留。
  const projects = rawProjects.map(project => normalizeProject(project as LegacyProject))
  const rawEngine = String((parsed.settings as Record<string, unknown> | undefined)?.engine ?? '')
  const rawSettings = (parsed.settings ?? {}) as Partial<Settings>
  const engine = (['uapi-text', 'uapi-ai', 'google-local', 'custom'].includes(rawEngine)
    ? rawEngine
    : 'uapi-text') as Settings['engine']
  const mergedSettings = { ...defaults.settings, ...rawSettings, engine }
  // 离线模型关掉时不允许残留 Google 本地引擎，避免选到不可用的参考源。
  if (!mergedSettings.offlineModels && mergedSettings.engine === 'google-local') mergedSettings.engine = 'uapi-text'
  mergedSettings.zoom = Number.isFinite(rawSettings.zoom)
    ? Math.max(-3, Math.min(3, Number(rawSettings.zoom)))
    : 0
  return {
    ...defaults,
    ...parsed,
    version: 6,
    settings: mergedSettings,
    projects,
    glossary: Array.isArray(parsed.glossary) ? parsed.glossary : [],
    queryHistory: Array.isArray(parsed.queryHistory) ? parsed.queryHistory : [],
    panelOrder: Array.isArray(parsed.panelOrder) && parsed.panelOrder.length === 3 ? parsed.panelOrder : defaults.panelOrder,
    cache: parsed.cache && typeof parsed.cache === 'object' ? parsed.cache : {},
  }
}

/** 桌面端优先从本机 JSON 文件读取；浏览器调试时回退 localStorage。 */
export async function loadInitialState(): Promise<AppState> {
  const defaults = createDefaultState()
  const api = desktopAPI()
  if (api) {
    try {
      const raw = await api.loadState()
      return raw ? migrate(raw as Partial<AppState>, defaults) : defaults
    } catch {
      return defaults
    }
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
      ?? localStorage.getItem('cynthia.translate.state.v5')
      ?? localStorage.getItem('cynthia.translate.state.v4')
      ?? localStorage.getItem('cynthia.translate.state.v3')
      ?? localStorage.getItem('cynthia.translate.state.v2')
      ?? localStorage.getItem('cynthia.translate.state.v1')
    if (!raw) return defaults
    return migrate(JSON.parse(raw) as Partial<AppState>, defaults)
  } catch {
    return defaults
  }
}

let pendingSave: ReturnType<typeof setTimeout> | null = null

/** 防抖落盘，避免逐字输入时频繁写文件。 */
export function saveState(state: AppState): boolean {
  const api = desktopAPI()
  if (api) {
    if (pendingSave) clearTimeout(pendingSave)
    pendingSave = setTimeout(() => {
      pendingSave = null
      void api.saveState(state).catch(() => { /* 磁盘写入失败不打断输入 */ })
    }, 260)
    return true
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export async function downloadText(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const api = desktopAPI()
  if (api) {
    const saved = await api.saveTextFile({ filename, content })
    if (saved) return
  }
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportBackup(state: AppState) {
  const stamp = new Date().toISOString().slice(0, 10)
  void downloadText(`cynthia-translate-backup-${stamp}.json`, JSON.stringify(state, null, 2), 'application/json')
}

export async function parseBackup(file: File): Promise<AppState> {
  const text = await file.text()
  const parsed = JSON.parse(text) as Partial<AppState>
  if (!Array.isArray(parsed.projects)) throw new Error('备份文件中没有项目数据')
  return migrate(parsed, createDefaultState())
}
