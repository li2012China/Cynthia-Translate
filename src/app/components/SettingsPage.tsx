import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, BookOpen, CheckCircle2, Code2, Database, Download, FolderOpen, Info, Loader2, Minus, Package, Plus, RefreshCw, RotateCcw, SlidersHorizontal, Trash2, Upload, WandSparkles } from 'lucide-react'
import { desktopAPI } from '../../lib/desktop'
import { testCustomEngine } from '../../lib/translator'
import type { UpdateInfo } from '../../lib/version'
import type { EngineMode, Settings, UapiContext, UapiStyle } from '../../lib/types'
import { fieldStyle, primaryButton } from '../styles'
import GooglePackPanel from './GooglePackPanel'

export interface AiConfig {
  styles?: Array<{ code: string; name: string; description?: string }>
  contexts?: Array<{ code: string; name: string; description?: string }>
  languages?: Array<{ code: string; name: string; native?: string }>
}

interface SettingsPageProps {
  settings: Settings
  engineLabel: string
  aiConfig: AiConfig | null
  nativeFrame: boolean
  version: string
  repoUrl: string
  updateInfo: UpdateInfo | null
  onCheckUpdate: () => Promise<UpdateInfo>
  onClose: () => void
  onChange: (next: Settings) => void
  onExportBackup: () => void
  onImportBackup: (file: File) => void
  onClearCache: () => void
  onClearDictionaryCache: () => void
  onResetAll: () => void
}

type Category = 'engine' | 'packs' | 'dictionary' | 'habits' | 'data' | 'about' | 'developer'

const DEV_PASSWORD = '123456'
const AUTHOR_URL = 'https://space.bilibili.com/3546739839601525/?'

const categories: Array<{ id: Category; label: string; hint: string; Icon: typeof WandSparkles }> = [
  { id: 'engine', label: '参考引擎', hint: '翻译接口与 AI 风格', Icon: WandSparkles },
  { id: 'packs', label: '离线模型', hint: '本机 Google 语言包', Icon: Package },
  { id: 'dictionary', label: '在线词典', hint: '划词与词条查询', Icon: BookOpen },
  { id: 'habits', label: '对照与查词', hint: '交互开关', Icon: SlidersHorizontal },
  { id: 'data', label: '数据管理', hint: '备份与缓存', Icon: Database },
  { id: 'about', label: '关于', hint: '软件与作者', Icon: Info },
  { id: 'developer', label: '开发者模式', hint: '高级开关', Icon: Code2 },
]

const engines: Array<{ value: EngineMode; title: string; detail: string }> = [
  { value: 'uapi-text', title: 'UAPI 多语言文本翻译（推荐）', detail: '100+ 语种自动识别源语言，快速稳定' },
  { value: 'uapi-ai', title: 'UAPI AI 智能翻译', detail: '可选 4 种风格与 9 种专业场景' },
  { value: 'google-local', title: 'Google 本机离线包', detail: '按需从 dl.google.com 下载语言包到本机、不分发；Windows 端推理运行时适配中，参考仍由 UAPI 生成' },
  { value: 'custom', title: '自定义 AI 接口', detail: '接入 OpenAI 兼容模型，按「信达雅」风格生成参考译文' },
]

const fallbackStyles: Array<{ code: UapiStyle; name: string }> = [
  { code: 'casual', name: '随意口语化' },
  { code: 'professional', name: '专业商务' },
  { code: 'academic', name: '学术正式' },
  { code: 'literary', name: '文学艺术' },
]

const fallbackContexts: Array<{ code: UapiContext; name: string }> = [
  { code: 'general', name: '通用' },
  { code: 'business', name: '商务' },
  { code: 'technical', name: '技术' },
  { code: 'medical', name: '医疗' },
  { code: 'legal', name: '法律' },
  { code: 'marketing', name: '市场营销' },
  { code: 'entertainment', name: '娱乐' },
  { code: 'education', name: '教育' },
  { code: 'news', name: '新闻' },
]

const card = 'liquid-surface rounded-2xl border border-white bg-white/60 p-4 shadow-[inset_0_1px_2px_#fff]'

function DevToggle({ title, detail, checked, onChange }: { title: string; detail: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl px-1 py-2 transition-colors duration-200 hover:bg-white/70">
      <span>
        <span className="block text-sm font-bold">{title}</span>
        <span className="mt-0.5 block text-xs text-[#4d5c78]">{detail}</span>
      </span>
      <input type="checkbox" checked={checked} onChange={onChange} className="size-5 shrink-0 accent-indigo-700" />
    </label>
  )
}

export default function SettingsPage({
  settings,
  engineLabel,
  aiConfig,
  nativeFrame,
  version,
  repoUrl,
  updateInfo,
  onCheckUpdate,
  onClose,
  onChange,
  onExportBackup,
  onImportBackup,
  onClearCache,
  onClearDictionaryCache,
  onResetAll,
}: SettingsPageProps) {
  const [active, setActive] = useState<Category>('engine')
  const [leaving, setLeaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState('')
  const [checking, setChecking] = useState(false)
  const [checkError, setCheckError] = useState('')
  const [devPassword, setDevPassword] = useState('')
  const [devError, setDevError] = useState('')
  const [zoomDisplay, setZoomDisplay] = useState(settings.zoom)
  const fileInput = useRef<HTMLInputElement>(null)
  const closeTimer = useRef<number | null>(null)

  const requestClose = useCallback(() => {
    if (leaving) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { onClose(); return }
    setLeaving(true)
    closeTimer.current = window.setTimeout(onClose, 190)
  }, [leaving, onClose])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') requestClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [requestClose])

  // 仅在组件卸载时清理退出定时器，避免 requestClose 引用变化打断退出动画。
  useEffect(() => () => { if (closeTimer.current) clearTimeout(closeTimer.current) }, [])

  useEffect(() => { setTestResult('') }, [settings.customBaseUrl, settings.customApiKey, settings.customModel])

  useEffect(() => desktopAPI()?.onZoomChange(level => setZoomDisplay(level)) ?? (() => {}), [])

  const visible = useMemo(() => categories.filter(item =>
    (item.id !== 'packs' || settings.offlineModels) && (item.id !== 'developer' || settings.developerMode),
  ), [settings.offlineModels, settings.developerMode])

  // 关闭开发者模式或离线模型后，当前分类可能已不存在，退回参考引擎。
  useEffect(() => {
    if (!visible.some(item => item.id === active)) setActive('engine')
  }, [visible, active])

  const patch = (partial: Partial<Settings>) => onChange({ ...settings, ...partial })

  async function runTest() {
    setTesting(true)
    setTestResult('')
    try {
      const translated = await testCustomEngine(settings)
      setTestResult(`连接成功：Hello, world! → ${translated}`)
    } catch (error) {
      setTestResult(`连接失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setTesting(false)
    }
  }

  function openLink(url: string) {
    const api = desktopAPI()
    if (api) void api.openExternal(url)
    else window.open(url, '_blank', 'noopener,noreferrer')
  }

  async function runUpdateCheck() {
    setChecking(true)
    setCheckError('')
    try {
      await onCheckUpdate()
    } catch (error) {
      setCheckError(error instanceof Error ? error.message : '检查更新失败')
    } finally {
      setChecking(false)
    }
  }

  function unlockDeveloper() {
    if (devPassword !== DEV_PASSWORD) {
      setDevError('密码不正确')
      return
    }
    setDevError('')
    setDevPassword('')
    patch({ developerMode: true })
    setActive('developer')
  }

  function toggleOfflineModels() {
    const next = !settings.offlineModels
    patch(next ? { offlineModels: true } : { offlineModels: false, ...(settings.engine === 'google-local' ? { engine: 'uapi-text' as const } : {}) })
  }

  function toggleNativeFrame() {
    const next = !settings.nativeFrame
    patch({ nativeFrame: next })
    // 主进程会等待状态落盘后重建窗口，此处不再 await 已销毁的渲染进程。
    void desktopAPI()?.windowSetFrame(next).catch(() => {})
  }

  function toggleDevTools() {
    const next = !settings.devTools
    patch({ devTools: next })
    void desktopAPI()?.windowSetDevTools(next).catch(() => {})
  }

  async function changeZoom(delta: number) {
    const base = await desktopAPI()?.windowZoom().catch(() => settings.zoom) ?? settings.zoom
    const next = delta === 0 ? 0 : Math.max(-3, Math.min(3, Math.round((base + delta) * 2) / 2))
    const level = await desktopAPI()?.windowSetZoom(next).catch(() => next) ?? next
    setZoomDisplay(level)
    patch({ zoom: level })
  }

  const styles = (aiConfig?.styles?.length ? aiConfig.styles : fallbackStyles) as Array<{ code: UapiStyle; name: string }>
  const contexts = (aiConfig?.contexts?.length ? aiConfig.contexts : fallbackContexts) as Array<{ code: UapiContext; name: string }>
  const current = visible.find(item => item.id === active) ?? visible[0]

  function renderEngine() {
    return (
      <div className="grid gap-5">
        <section className="grid gap-2.5">
          <div className="grid gap-2">
            {engines.filter(item => item.value !== 'google-local' || settings.offlineModels).map(item => (
              <button
                type="button"
                key={item.value}
                onClick={() => patch({ engine: item.value })}
                aria-pressed={settings.engine === item.value}
                className={`rounded-2xl border p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 ${settings.engine === item.value ? 'border-indigo-400 bg-indigo-50/90 shadow-[0_4px_14px_#4f46e51a]' : 'border-white/90 bg-white/55 hover:bg-white/85'}`}
              >
                <div className="flex items-center gap-2 text-sm font-bold">
                  <span className={`grid size-4 place-items-center rounded-full border transition-colors duration-200 ${settings.engine === item.value ? 'border-indigo-700 bg-indigo-700 text-white' : 'border-[#aebbd2]'}`}>
                    {settings.engine === item.value && <CheckCircle2 size={12} />}
                  </span>
                  {item.title}
                </div>
                <p className="mt-1 pl-6 text-xs leading-relaxed text-[#4d5c78]">{item.detail}</p>
              </button>
            ))}
          </div>
        </section>

        {(settings.engine === 'uapi-text' || settings.engine === 'uapi-ai' || settings.engine === 'google-local') && (
          <section className={`${card} grid gap-2`}>
            <label className="grid gap-1.5 text-sm font-semibold">
              UAPI API Key（可选，提升额度与速率）
              <input type="password" value={settings.uapiKey} onChange={event => patch({ uapiKey: event.target.value })} placeholder="留空使用免费访客积分" className={`${fieldStyle} min-h-11 px-3 text-sm font-normal`} />
              <span className="text-xs font-normal text-[#4d5c78]">由桌面主进程读取并附在 Authorization 头，Key 仅保存在本机文件，不写入代码。</span>
            </label>
          </section>
        )}

        {settings.engine === 'uapi-ai' && (
          <section className={`${card} grid gap-3`}>
            <h3 className="text-sm font-bold">AI 翻译风格与场景</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-xs font-semibold">
                风格（style）
                <select value={settings.uapiStyle} onChange={event => patch({ uapiStyle: event.target.value as UapiStyle })} className={`${fieldStyle} min-h-10 px-2 text-xs font-normal`}>
                  {styles.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
                </select>
              </label>
              <label className="grid gap-1.5 text-xs font-semibold">
                场景（context）
                <select value={settings.uapiContext} onChange={event => patch({ uapiContext: event.target.value as UapiContext })} className={`${fieldStyle} min-h-10 px-2 text-xs font-normal`}>
                  {contexts.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
                </select>
              </label>
            </div>
            <label className="flex cursor-pointer items-center justify-between gap-3 text-xs font-semibold">
              <span>保留原文换行与格式（preserve_format）</span>
              <input type="checkbox" checked={settings.uapiPreserveFormat} onChange={event => patch({ uapiPreserveFormat: event.target.checked })} className="size-4 accent-indigo-700" />
            </label>
            <p className="text-[11px] text-[#4d5c78]">语言列表由 GET /api/v1/ai/translate/languages 动态获取，支持 {aiConfig?.languages?.length ?? 63} 种语言。</p>
          </section>
        )}

        {settings.engine === 'custom' && (
          <section className={`${card} grid gap-3`}>
            <label className="grid gap-1.5 text-sm font-semibold">
              接口地址（OpenAI 兼容）
              <input value={settings.customBaseUrl} onChange={event => patch({ customBaseUrl: event.target.value })} placeholder="https://api.openai.com/v1 或 http://localhost:11434/v1" className={`${fieldStyle} min-h-11 px-3 text-sm font-normal`} />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold">
              API Key（本地模型可留空）
              <input type="password" value={settings.customApiKey} onChange={event => patch({ customApiKey: event.target.value })} placeholder="sk-..." className={`${fieldStyle} min-h-11 px-3 text-sm font-normal`} />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold">
              模型名称
              <input value={settings.customModel} onChange={event => patch({ customModel: event.target.value })} placeholder="gpt-4o-mini / deepseek-chat / qwen2.5" className={`${fieldStyle} min-h-11 px-3 text-sm font-normal`} />
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={runTest} disabled={testing} className={primaryButton}>
                {testing ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                测试连接
              </button>
              {testResult && <span className={`text-xs font-semibold break-all ${testResult.startsWith('连接成功') ? 'text-emerald-700' : 'text-rose-700'}`}>{testResult}</span>}
            </div>
            <p className="text-xs leading-relaxed text-[#4d5c78]">请求由桌面主进程直接发出，无浏览器跨域限制；API Key 仅保存在本机文件。</p>
          </section>
        )}
      </div>
    )
  }

  function renderAbout() {
    return (
      <div className="grid gap-5">
        <section className={`${card} grid gap-2`}>
          <h3 lang="en" className="text-2xl font-extrabold tracking-tight">Cynthia Translate</h3>
          <p className="text-sm text-[#4d5c78]">人工对照翻译工作台</p>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={AUTHOR_URL}
              target="_blank"
              rel="noreferrer"
              onClick={event => { event.preventDefault(); openLink(AUTHOR_URL) }}
              className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white bg-white/75 px-3 py-1.5 text-sm font-bold text-indigo-900 hover:bg-white"
            >
              作者：马太Matthew <ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <a
              href={repoUrl}
              target="_blank"
              rel="noreferrer"
              onClick={event => { event.preventDefault(); openLink(repoUrl) }}
              className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white bg-white/75 px-3 py-1.5 text-sm font-bold text-indigo-900 hover:bg-white"
            >
              项目仓库 <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
        </section>

        <section className={`${card} grid gap-2.5`}>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold">发行更新</h3>
            <span className="rounded-full border border-white bg-white/80 px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-indigo-900">版本 {version}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => void runUpdateCheck()} disabled={checking} className={primaryButton + ' min-h-9 text-xs'}>
              {checking ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
              检查更新
            </button>
            {updateInfo && (
              updateInfo.updateAvailable ? (
                <button type="button" onClick={() => openLink(`${repoUrl}/releases`)} className="inline-flex min-h-9 items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-3 text-xs font-bold text-indigo-900 hover:bg-indigo-100">
                  发现新版本 {updateInfo.version} · 前往下载 <ArrowUpRight size={13} />
                </button>
              ) : <span className="text-xs font-semibold text-emerald-800">已是最新版本 {version}</span>
            )}
          </div>
          {checkError && <p role="alert" className="text-xs font-bold text-rose-700">{checkError}</p>}
        </section>

        {!settings.developerMode && (
          <section className={`${card} grid gap-2`}>
            <h3 className="text-sm font-bold">开发者选项</h3>
            <form className="flex flex-wrap items-center gap-2" onSubmit={event => { event.preventDefault(); unlockDeveloper() }}>
              <input
                type="password"
                value={devPassword}
                onChange={event => { setDevPassword(event.target.value); setDevError('') }}
                placeholder="开发者密码"
                aria-label="开发者密码"
                className={`${fieldStyle} min-h-10 min-w-0 flex-1 px-3 text-sm`}
              />
              <button type="submit" className={primaryButton + ' min-h-10 text-xs'}>开启开发者模式</button>
            </form>
            {devError && <p role="alert" className="text-xs font-bold text-rose-700">{devError}</p>}
          </section>
        )}
      </div>
    )
  }

  function renderDeveloper() {
    return (
      <div className="grid gap-5">
        <section className={`${card} grid gap-1`}>
          <h3 className="mb-1 text-sm font-bold">高级开关</h3>
          <DevToggle title="离线模型" detail="启用本机 Google 语言包目录与离线参考引擎" checked={settings.offlineModels} onChange={toggleOfflineModels} />
          <DevToggle title="Windows 原生窗口" detail="切换为系统标题栏与菜单栏，窗口将重新创建" checked={settings.nativeFrame} onChange={toggleNativeFrame} />
          <DevToggle title="开发人员调试" detail="允许 F12 / Ctrl+Shift+I 并打开开发者工具" checked={settings.devTools} onChange={toggleDevTools} />
        </section>

        <section className={`${card} grid gap-3`}>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold">页面缩放</h3>
            <span className="rounded-full border border-white bg-white/80 px-3 py-1 text-xs font-extrabold text-indigo-900">{Math.round(1.2 ** zoomDisplay * 100)}%</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void changeZoom(-0.5)} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#aebbd2] bg-white/80 px-3.5 text-xs font-bold hover:bg-white"><Minus size={14} />缩小</button>
            <button type="button" onClick={() => void changeZoom(0.5)} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#aebbd2] bg-white/80 px-3.5 text-xs font-bold hover:bg-white"><Plus size={14} />放大</button>
            <button type="button" onClick={() => void changeZoom(0)} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#aebbd2] bg-white/80 px-3.5 text-xs font-bold hover:bg-white"><RotateCcw size={14} />实际大小</button>
          </div>
        </section>

        <button
          type="button"
          onClick={() => { patch({ developerMode: false }); setActive('about') }}
          className="inline-flex min-h-10 w-fit items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50/80 px-3.5 text-xs font-bold text-rose-800 hover:bg-rose-100"
        >退出开发者模式</button>
      </div>
    )
  }

  function renderContent() {
    switch (active) {
      case 'engine': return renderEngine()
      case 'packs': return <GooglePackPanel />
      case 'dictionary': return (
        <section className={`${card} grid gap-2.5`}>
          <h3 className="text-sm font-bold">在线词典（uapis.cn）</h3>
          <p className="text-xs leading-relaxed text-[#4d5c78]">划词与右侧「查词」使用 UAPI 单词查询接口，由桌面主进程直连，提供英美音标与发音、中文/英文释义、词形变化、词组、近义词与双语例句；结果缓存 7 天，重复查同一词不重复扣额。</p>
          <button type="button" onClick={onClearDictionaryCache} className="inline-flex min-h-9 self-start items-center gap-1.5 rounded-full border border-[#aebbd2] bg-white/80 px-3 text-xs font-bold hover:bg-white"><Trash2 size={13} />清空在线词典缓存</button>
        </section>
      )
      case 'habits': return (
        <section className={`${card} grid gap-2`}>
          <h3 className="text-sm font-bold">对照与查词习惯</h3>
          {([
            ['lookupOnSelect', '划词自动弹出释义', '选中原文词语时立即显示快捷查词浮层；关闭后可双击词语查询'],
            ['highlightTerms', '原文高亮术语', '术语表中的词在原文中以黄色下划线标出，悬停可看固定译法'],
            ['showReference', '显示机翻参考结果', '点击「机翻参考」后从按钮左侧弹出结果浮层；关闭后仍会生成，但不自动弹出'],
          ] as const).map(([key, title, detail]) => (
            <label key={key} className="flex cursor-pointer items-center justify-between gap-4 rounded-xl px-1 py-1.5 transition-colors duration-200 hover:bg-white/70">
              <span>
                <span className="block text-sm font-bold">{title}</span>
                <span className="mt-0.5 block text-xs text-[#4d5c78]">{detail}</span>
              </span>
              <input type="checkbox" checked={settings[key]} onChange={event => patch({ [key]: event.target.checked })} className="size-5 shrink-0 accent-indigo-700" />
            </label>
          ))}
        </section>
      )
      case 'data': return (
        <section className={`${card} grid gap-3`}>
          <h3 className="text-sm font-bold">数据管理</h3>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onExportBackup} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#aebbd2] bg-white/80 px-3.5 text-xs font-bold transition-transform duration-200 hover:-translate-y-0.5 hover:bg-white"><Download size={15} />导出备份</button>
            <button type="button" onClick={() => fileInput.current?.click()} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#aebbd2] bg-white/80 px-3.5 text-xs font-bold transition-transform duration-200 hover:-translate-y-0.5 hover:bg-white"><Upload size={15} />导入备份</button>
            <button type="button" onClick={() => void desktopAPI()?.googleOpenFolder()} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#aebbd2] bg-white/80 px-3.5 text-xs font-bold transition-transform duration-200 hover:-translate-y-0.5 hover:bg-white"><FolderOpen size={15} />打开离线模型目录</button>
            <button type="button" onClick={onClearCache} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#aebbd2] bg-white/80 px-3.5 text-xs font-bold transition-transform duration-200 hover:-translate-y-0.5 hover:bg-white"><Trash2 size={15} />清空翻译缓存</button>
            <button type="button" onClick={onResetAll} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#aebbd2] bg-white/80 px-3.5 text-xs font-bold text-rose-800 transition-transform duration-200 hover:-translate-y-0.5 hover:bg-white"><RotateCcw size={15} />恢复示例数据</button>
          </div>
          <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={event => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) onImportBackup(file)
          }} />
        </section>
      )
      case 'about': return renderAbout()
      case 'developer': return renderDeveloper()
    }
  }

  return (
    <div className={`fixed inset-x-0 ${nativeFrame ? 'top-0' : 'top-[48px]'} bottom-0 z-40 flex overflow-hidden border-t border-white/70 bg-[#eef2ff] text-[#182440] ${leaving ? 'cynthia-page-out' : 'cynthia-page-in'}`}>
      <aside className="flex w-[250px] shrink-0 flex-col border-r border-white/80 bg-white/45 p-5">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">设置</h1>
          <p lang="en" className="mt-0.5 text-xs font-semibold text-[#5d6a83]">Cynthia Translate</p>
        </div>
        <nav aria-label="设置分类" className="relative mt-7 grid gap-1.5">
          <span
            aria-hidden="true"
            className="liquid-indicator liquid-surface liquid-edge pointer-events-none absolute inset-x-0 top-0 h-14 rounded-2xl border border-white/90 bg-white/85"
            style={{ transform: `translateY(${visible.findIndex(item => item.id === current.id) * 62}px)` }}
          />
          {visible.map(({ id, label, hint, Icon }) => (
            <button
              key={id}
              type="button"
              aria-current={active === id}
              onClick={() => setActive(id)}
              className={`liquid-press relative z-[1] flex min-h-14 items-center gap-3 rounded-2xl px-3 text-left ${active === id ? '' : 'hover:bg-white/45'}`}
            >
              <span className={`grid size-9 shrink-0 place-items-center rounded-xl transition-colors duration-300 ${active === id ? 'bg-indigo-100 text-indigo-800' : 'bg-white/70 text-[#5d6a83]'}`}><Icon aria-hidden="true" size={17} /></span>
              <span className="min-w-0">
                <span className="block text-sm font-bold">{label}</span>
                <span className="block truncate text-[11px] text-[#6b7799]">{hint}</span>
              </span>
            </button>
          ))}
        </nav>
        <div className="mt-auto rounded-2xl border border-white bg-white/60 px-3 py-2.5">
          <p className="text-[11px] font-semibold text-[#6b7799]">当前参考引擎</p>
          <p className="mt-0.5 text-xs font-extrabold text-indigo-900">{engineLabel}</p>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-white/70 bg-[#eef2ff]/95 px-7 py-5">
          <div>
            <h2 className="text-xl font-bold">{current.label}</h2>
            <p className="mt-0.5 text-xs text-[#5d6a83]">{current.hint}</p>
          </div>
          <button
            type="button"
            onClick={requestClose}
            className="liquid-sheen liquid-press inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white bg-white/75 px-3.5 text-xs font-bold text-[#354360] shadow-sm hover:-translate-y-0.5 hover:bg-white"
          ><ArrowLeft size={15} />返回工作台</button>
        </header>
        <div key={active} className="cynthia-section-in mx-auto w-full max-w-[780px] px-7 py-6">
          {renderContent()}
        </div>
      </main>
    </div>
  )
}
