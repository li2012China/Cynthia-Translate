import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Download, FolderOpen, Loader2, RefreshCw, Search, Trash2 } from 'lucide-react'
import { desktopAPI, type GoogleCatalog, type GoogleProgress } from '../../lib/desktop'
import { pillButton } from '../styles'

const commonPairs = ['en_zh', 'zh_en', 'en_ja', 'ja_en', 'en_ko', 'ko_en', 'en_fr', 'fr_en', 'en_de', 'de_en', 'en_es', 'es_en', 'zh_ja', 'ja_zh']

const formatBytes = (bytes: number) => {
  if (!bytes) return '0 MB'
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export default function GooglePackPanel() {
  const [catalog, setCatalog] = useState<GoogleCatalog | null>(null)
  const [loading, setLoading] = useState(false)
  const [busyPair, setBusyPair] = useState<string | null>(null)
  const [progress, setProgress] = useState<GoogleProgress | null>(null)
  const [filter, setFilter] = useState('')
  const [message, setMessage] = useState('')

  const refresh = useCallback(async (force = false) => {
    const api = desktopAPI()
    if (!api) { setMessage('仅在桌面应用中可用'); return }
    setLoading(true)
    setMessage('')
    try {
      setCatalog(await api.googleCatalog({ refresh: force }))
    } catch (error) {
      setMessage(`读取离线包清单失败：${error instanceof Error ? error.message : '网络不可用'}`)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
    const api = desktopAPI()
    if (!api) return
    return api.onGoogleProgress(setProgress)
  }, [refresh])

  async function download(pair: string) {
    const api = desktopAPI()
    if (!api) return
    setBusyPair(pair)
    setProgress(null)
    setMessage('')
    try {
      const meta = await api.googleDownload(pair)
      setMessage(`已下载并校验 ${meta.pair}：${meta.files.length} 个文件，共 ${formatBytes(meta.totalBytes)}`)
      await refresh()
    } catch (error) {
      setMessage(`下载 ${pair} 失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setBusyPair(null)
      setProgress(null)
    }
  }

  async function remove(pair: string) {
    const api = desktopAPI()
    if (!api) return
    await api.googleDelete(pair)
    setMessage(`已清理本机 ${pair} 模型文件`)
    await refresh()
  }

  async function clearAll() {
    const api = desktopAPI()
    if (!api) return
    await api.googleClear()
    setMessage('已清空本机全部 Google 离线模型')
    await refresh()
  }

  const api = desktopAPI()
  const all = catalog?.pairs ?? []
  const installed = catalog?.installed ?? {}
  const installedKeys = Object.keys(installed)
  const filtered = filter.trim()
    ? all.filter(item => item.pair.includes(filter.trim().toLowerCase()))
    : [
        ...all.filter(item => commonPairs.includes(item.pair)),
        ...all.filter(item => installed[item.pair] && !commonPairs.includes(item.pair)),
      ].slice(0, 14)

  return (
    <section className="grid gap-3 rounded-2xl border border-white bg-white/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold">Google 离线语言包</h3>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => void refresh(true)} disabled={loading} title="刷新线上配置清单" className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[#aebbd2] bg-white/80 px-2.5 text-xs font-bold hover:bg-white">
            {loading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}刷新
          </button>
          <button type="button" onClick={() => void api?.googleOpenFolder()} title="打开本机模型目录" className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[#aebbd2] bg-white/80 px-2.5 text-xs font-bold hover:bg-white">
            <FolderOpen size={13} />目录
          </button>
        </div>
      </div>

      <label className="flex min-h-9 items-center gap-2 rounded-xl border border-white bg-white/80 px-3">
        <Search aria-hidden="true" size={14} className="text-[#6b7799]" />
        <input
          value={filter}
          onChange={event => setFilter(event.target.value)}
          placeholder="筛选语言对，如 en_zh、zh_en、en_ja"
          className="min-w-0 flex-1 bg-transparent text-xs outline-none"
        />
      </label>

      {busyPair && progress && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/80 p-2.5 text-xs">
          <p className="font-bold text-indigo-900">下载 {busyPair} · {progress.index}/{progress.total}：{progress.file}</p>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-indigo-200">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all"
              style={{ width: `${Math.max(3, Math.round(((progress.doneCount ?? progress.index - 1) + (progress.expected ? (progress.received ?? 0) / progress.expected : progress.completed ? 1 : 0.2)) / Math.max(1, progress.total) * 100))}%` }}
            />
          </div>
        </div>
      )}

      <div className="grid max-h-52 gap-1.5 overflow-y-auto pr-1">
        {filtered.length ? filtered.map(item => {
          const meta = installed[item.pair]
          const active = busyPair === item.pair
          return (
            <div key={item.pair} className="flex items-center gap-2 rounded-xl border border-white bg-white/70 px-2.5 py-1.5">
              <span className="min-w-0 flex-1 font-mono text-xs font-bold">{item.pair}</span>
              <span className="text-[11px] text-[#5d6a83]">{item.files} 文件</span>
              {meta ? (
                <>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800">
                    <CheckCircle2 size={12} />{formatBytes(meta.totalBytes)}
                  </span>
                  <button type="button" disabled={Boolean(busyPair)} onClick={() => void remove(item.pair)} title="删除本机该语言包" className="grid size-7 place-items-center rounded-full text-[#8b5b5b] hover:bg-rose-50"><Trash2 size={13} /></button>
                </>
              ) : (
                <button type="button" disabled={Boolean(busyPair)} onClick={() => void download(item.pair)} className={pillButton + ' min-h-7 px-2.5 text-[11px]'}>
                  {active ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}下载
                </button>
              )}
            </div>
          )
        }) : <p className="py-3 text-center text-xs text-[#5d6a83]">没有匹配的语言对</p>}
      </div>

      {message && <p className="text-xs font-semibold text-indigo-900">{message}</p>}

      {installedKeys.length > 0 && (
        <button type="button" onClick={() => void clearAll()} className="inline-flex min-h-8 self-start items-center gap-1.5 rounded-full border border-rose-200 bg-white/80 px-3 text-xs font-bold text-rose-800 hover:bg-rose-50">
          <Trash2 size={13} />清空本机全部离线模型
        </button>
      )}
    </section>
  )
}
