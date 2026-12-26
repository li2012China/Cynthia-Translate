import type { TimedMeta } from './timed'

export type LangCode = string

export type ProjectGroup = 'recent' | 'workspace'

/** 一个项目就是一份完整文档：整篇原文、整篇人工译文，机翻仅作为整篇参考，绝不自动覆盖译文。 */
export interface Project {
  id: string
  name: string
  source: string
  translation: string
  reference?: string
  note?: string
  /** 存在时表示按单元编辑的字幕/歌词项目，保留时间轴与文件头。 */
  timed?: TimedMeta
  group: ProjectGroup
  archived?: boolean
  srcLang: LangCode
  tgtLang: LangCode
  createdAt: number
  updatedAt: number
}

export interface GlossaryEntry {
  id: string
  source: string
  target: string
  note?: string
}

/** 机翻参考引擎：UAPI 标准 / UAPI AI / Google 本机离线包 / 自定义 AI */
export type EngineMode = 'uapi-text' | 'uapi-ai' | 'google-local' | 'custom'

export type UapiStyle = 'casual' | 'professional' | 'academic' | 'literary'
export type UapiContext =
  | 'general' | 'business' | 'technical' | 'medical' | 'legal'
  | 'marketing' | 'entertainment' | 'education' | 'news'

export interface Settings {
  engine: EngineMode
  uapiKey: string
  uapiStyle: UapiStyle
  uapiContext: UapiContext
  uapiPreserveFormat: boolean
  customBaseUrl: string
  customApiKey: string
  customModel: string
  lookupOnSelect: boolean
  highlightTerms: boolean
  showReference: boolean
  /** 开发者模式：密码解锁后才在设置页出现对应分类。 */
  developerMode: boolean
  offlineModels: boolean
  nativeFrame: boolean
  devTools: boolean
  zoom: number
}

export interface TranslationResult {
  text: string
  engine: 'uapi-text' | 'uapi-ai' | 'google-local' | 'custom' | 'offline' | 'cache'
  warning?: string
}

export interface AppState {
  version: number
  projects: Project[]
  glossary: GlossaryEntry[]
  settings: Settings
  queryHistory: string[]
  panelOrder: string[]
  cache: Record<string, string>
}

export type Panel = 'projects' | 'editor' | 'dictionary'
