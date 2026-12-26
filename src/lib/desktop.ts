/** Electron 桌面桥接接口类型与便捷访问。 */

export interface GooglePackFile {
  url: string
  filename: string
  bytes: number
  sha256: string
  kind: 'nmt' | 'dictionary' | 'pbmt'
}

export interface GooglePackMeta {
  pair: string
  profileUrl: string
  downloadedAt: number
  totalBytes: number
  files: GooglePackFile[]
}

export interface GoogleCatalog {
  profileUrl: string
  profileSource: string
  profileBytes: number
  cacheDir: string
  installed: Record<string, {
    pair: string
    files: number
    totalBytes: number
    downloadedAt: number
    profileUrl: string
  }>
  pairs: Array<{
    pair: string
    files: number
    installed: boolean
    kinds: string[]
  }>
}

export interface GoogleProgress {
  pair: string
  file: string
  index: number
  total: number
  doneCount?: number
  received?: number
  expected?: number
  completed?: boolean
}

export interface DesktopAPI {
  info: () => Promise<{
    isPackaged: boolean
    version: string
    platform: string
    dataDir: string
    packsDir: string
  }>
  loadState: () => Promise<unknown | null>
  saveState: (state: unknown) => Promise<boolean>
  windowMinimize: () => Promise<boolean>
  windowToggleMaximize: () => Promise<boolean>
  windowClose: () => Promise<boolean>
  windowIsMaximized: () => Promise<boolean>
  windowSetFrame: (native: boolean) => Promise<boolean>
  windowSetDevTools: (enabled: boolean) => Promise<boolean>
  windowSetZoom: (level: number) => Promise<number>
  windowZoom: () => Promise<number>
  openExternal: (url: string) => Promise<boolean>
  openDataFolder: () => Promise<string>
  quitApp: () => Promise<boolean>
  checkUpdate: () => Promise<{ version: string; url: string }>
  onWindowState: (callback: (state: { maximized: boolean }) => void) => () => void
  onZoomChange: (callback: (level: number) => void) => () => void
  uapiTranslate: (payload: { text: string; toLang: string; apiKey?: string }) => Promise<string>
  uapiAiTranslate: (payload: {
    text: string
    targetLang: string
    sourceLang?: string
    style?: string
    context?: string
    preserveFormat?: boolean
    apiKey?: string
  }) => Promise<string>
  uapiLanguages: (apiKey?: string) => Promise<{
    languages?: Array<{ code: string; name: string; native?: string }>
    styles?: Array<{ code: string; name: string; description?: string }>
    contexts?: Array<{ code: string; name: string; description?: string }>
    performance?: Record<string, unknown>
  }>
  customTranslate: (payload: {
    baseUrl: string
    apiKey?: string
    model: string
    system: string
    text: string
  }) => Promise<string>
  uapiDictionary: (payload: { word: string; lang?: string; apiKey?: string }) => Promise<{
    status: number
    ok: boolean
    data?: unknown
    contentType?: string
  }>
  uapiAudio: (payload: { audioPath: string; apiKey?: string }) => Promise<string | null>
  googleCatalog: (options?: { refresh?: boolean }) => Promise<GoogleCatalog>
  googleInstalled: () => Promise<GoogleCatalog['installed']>
  googleRoute: (payload: { source: string; target: string }) => Promise<{
    source: string
    target: string
    direct: string
    mode: 'direct' | 'bridge'
    steps: string[]
    installed: Record<string, boolean>
    missing: string[]
  }>
  googleDownload: (pair: string) => Promise<GooglePackMeta>
  googleDelete: (pair: string) => Promise<boolean>
  googleClear: () => Promise<boolean>
  googleOpenFolder: () => Promise<string>
  saveTextFile: (payload: { filename: string; content: string }) => Promise<string | false>
  onGoogleProgress: (callback: (progress: GoogleProgress) => void) => () => void
  onMenu: (callback: (action: 'import' | 'export' | 'settings' | string) => void) => () => void
}

declare global {
  interface Window {
    desktopAPI?: DesktopAPI
  }
}

export const desktopAPI = (): DesktopAPI | undefined => window.desktopAPI
export const isDesktopApp = (): boolean => Boolean(window.desktopAPI)
