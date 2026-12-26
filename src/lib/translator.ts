import { desktopAPI } from './desktop'
import { offlineTranslate } from './dictionary'
import { detectLanguage, languageName, toGooglePair, toUapiCode } from './languages'

export interface GoogleRoute {
  direct: string
  mode: 'direct' | 'bridge'
  steps: string[]
  installed: Record<string, boolean>
  missing: string[]
}

function normalizeLang(code: LangCode | string): string {
  const base = String(code || 'en').toLowerCase().split(/[-_]/)[0]
  return base === 'zh' || base === 'cmn' ? 'zh' : /^[a-z]{2,3}$/.test(base) ? base : 'en'
}
import type { GlossaryEntry, LangCode, Settings, TranslationResult } from './types'

export interface TranslateOptions {
  source: LangCode
  target: LangCode
  settings: Settings
  glossary: GlossaryEntry[]
  cache: Record<string, string>
  onCacheEntry?: (key: string, value: string) => void
  signal?: AbortSignal
}

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

interface ProtectedText {
  text: string
  markers: Array<{ marker: string; target: string }>
}

function protectGlossary(text: string, glossary: GlossaryEntry[]): ProtectedText {
  const markers: Array<{ marker: string; target: string }> = []
  let output = text
  const valid = glossary
    .map(item => ({ source: item.source.trim(), target: item.target.trim() }))
    .filter(item => item.source && item.target)
    .sort((a, b) => b.source.length - a.source.length)
    .slice(0, 40)

  valid.forEach((entry, index) => {
    const marker = `ZXCT${index}Z`
    const pattern = new RegExp(escapeRegExp(entry.source), 'gi')
    if (pattern.test(output)) {
      output = output.replace(pattern, marker)
      markers.push({ marker, target: entry.target })
    }
  })
  return { text: output, markers }
}

function restoreGlossary(text: string, markers: ProtectedText['markers']): string {
  let output = text
  for (const { marker, target } of markers) output = output.split(marker).join(target)
  return output
}

/** 将一行按句子边界与字节上限切分，避免超出 UAPI 单次请求限制。 */
function chunkLine(line: string, maxBytes = 2200): string[] {
  if (byteLength(line) <= maxBytes) return [line]
  const sentences = line.match(/[^。！？.!?;；]+[。！？.!?;；]*/g) ?? [line]
  const chunks: string[] = []
  let buffer = ''
  const flush = () => { if (buffer) { chunks.push(buffer); buffer = '' } }
  for (const sentence of sentences) {
    if (byteLength(buffer + sentence) <= maxBytes) { buffer += sentence; continue }
    flush()
    if (byteLength(sentence) <= maxBytes) { buffer = sentence; continue }
    let piece = ''
    for (const char of sentence) {
      if (byteLength(piece + char) > maxBytes) { chunks.push(piece); piece = char }
      else piece += char
    }
    buffer = piece
  }
  flush()
  return chunks
}

async function translateSegments(
  text: string,
  translateChunk: (chunk: string) => string | Promise<string>,
): Promise<string> {
  const lines = text.split('\n')
  const results: string[] = []
  for (const line of lines) {
    if (!line.trim()) { results.push(''); continue }
    const translated: string[] = []
    for (const chunk of chunkLine(line)) translated.push(await translateChunk(chunk))
    results.push(translated.join(''))
  }
  return results.join('\n')
}

function requireDesktop() {
  const api = desktopAPI()
  if (!api) throw new Error('请在 Cynthia Translate 桌面应用中运行')
  return api
}

function buildSystemPrompt(source: LangCode, target: LangCode, glossary: GlossaryEntry[]): string {
  const sourceLabel = source === 'auto' ? '自动识别' : languageName(source)
  const targetLabel = languageName(target)
  const terms = glossary
    .map(item => `${item.source.trim()} → ${item.target.trim()}`)
    .filter(line => line.length > 3)
    .slice(0, 60)
  return [
    '你是一位信奉「信、达、雅」的资深翻译家，译文需忠实原意、通顺自然、文辞得体。',
    `源语言：${sourceLabel}；目标语言：${targetLabel}。`,
    terms.length ? `必须严格遵循以下术语对照：\n${terms.join('\n')}` : '',
    '只输出译文正文，不要添加解释、注释、引号或 Markdown 标记；完整保留原文换行与段落结构。',
  ].filter(Boolean).join('\n')
}

/** 检查本机离线语言包路线；缺少直连模型（如 de_zh）时规划经英语的两段路线。 */
export async function inspectGooglePack(text: string, source: LangCode, target: LangCode) {
  const api = requireDesktop()
  const installed = await api.googleInstalled()
  const effective = source === 'auto' ? detectLanguage(text) : source
  const direct = toGooglePair(effective, target)
  const src = normalizeLang(effective)
  const tgt = normalizeLang(target)
  const bridgeA = `${src}_en`
  const bridgeB = `en_${tgt}`
  const route = api.googleRoute ? await api.googleRoute({ source: effective, target }).catch(() => null) : null
  const mode: 'direct' | 'bridge' = route?.mode ?? (src !== 'en' && tgt !== 'en' && src !== tgt && !installed[direct] ? 'bridge' : 'direct')
  const steps = route?.steps ?? (mode === 'bridge' ? [bridgeA, bridgeB] : [direct])
  return {
    direct,
    mode,
    steps,
    installed: Boolean(installed[direct]),
    bridge: mode === 'bridge',
    bridgeA: Boolean(installed[bridgeA]),
    bridgeB: Boolean(installed[bridgeB]),
    installedPairs: Object.keys(installed),
  }
}

/** 内置词典兜底也支持经英语桥接，弥补非英语直连词库缺失。 */
function offlineWithBridge(text: string, source: LangCode | string, target: LangCode): string {
  const src = normalizeLang(source)
  const tgt = normalizeLang(target)
  if (src !== 'en' && tgt !== 'en') {
    const middle = offlineTranslate(text, 'en')
    if (middle && middle !== text) return offlineTranslate(middle, target)
  }
  return offlineTranslate(text, target)
}

export async function fetchUapiConfig(apiKey = '') {
  return requireDesktop().uapiLanguages(apiKey)
}

export async function testCustomEngine(settings: Settings): Promise<string> {
  const api = requireDesktop()
  return api.customTranslate({
    baseUrl: settings.customBaseUrl,
    apiKey: settings.customApiKey,
    model: settings.customModel,
    system: buildSystemPrompt('en', 'zh-CN', []),
    text: 'Hello, world!',
  })
}

/**
 * 统一「机翻参考」入口。仅生成参考，不触碰人工译文。
 * 引擎：UAPI 标准翻译 / UAPI AI 翻译 / Google 本机离线包 / 自定义 AI 接口。
 */
export async function translateText(text: string, options: TranslateOptions): Promise<TranslationResult> {
  if (!text.trim()) return { text: '', engine: options.settings.engine === 'custom' ? 'custom' : 'uapi-text' }

  const { source, target, settings, glossary, cache, onCacheEntry, signal } = options
  if (signal?.aborted) throw new Error('已取消')
  const effectiveSource = source === 'auto' ? detectLanguage(text) : source
  const protectedInput = protectGlossary(text, glossary)
  const cacheKey = `${settings.engine}|${effectiveSource}|${target}|${protectedInput.text}`
  const cached = cache[cacheKey]
  if (cached) return { text: restoreGlossary(cached, protectedInput.markers), engine: 'cache' }

  const api = requireDesktop()
  let warning: string | undefined
  let output: string
  let engine: TranslationResult['engine']

  if (settings.engine === 'custom') {
    output = await translateSegments(protectedInput.text, async chunk => {
      const key = `custom|${settings.customBaseUrl}|${settings.customModel}|${effectiveSource}|${target}|${chunk}`
      if (cache[key]) return cache[key]
      const value = await api.customTranslate({
        baseUrl: settings.customBaseUrl,
        apiKey: settings.customApiKey,
        model: settings.customModel,
        system: buildSystemPrompt(effectiveSource, target, glossary),
        text: chunk,
      })
      onCacheEntry?.(key, value)
      return value
    })
    engine = 'custom'
  } else if (settings.engine === 'uapi-ai') {
    output = await translateSegments(protectedInput.text, async chunk => {
      const key = `uapi-ai|${settings.uapiStyle}|${settings.uapiContext}|${effectiveSource}|${target}|${chunk}`
      if (cache[key]) return cache[key]
      const value = await api.uapiAiTranslate({
        text: chunk,
        sourceLang: toUapiCode(effectiveSource),
        targetLang: toUapiCode(target),
        style: settings.uapiStyle,
        context: settings.uapiContext,
        preserveFormat: settings.uapiPreserveFormat,
        apiKey: settings.uapiKey,
      })
      onCacheEntry?.(key, value)
      return value
    })
    engine = 'uapi-ai'
  } else if (settings.engine === 'google-local' && settings.offlineModels !== false) {
    // 离线路线规划：缺少直连语言对（如 de_zh）时自动拆成「源语 → 英语 → 目标语」两段。
    const pack = await inspectGooglePack(protectedInput.text, effectiveSource, target).catch(() => null)
    const bridge = pack?.mode === 'bridge'
    const hint = bridge
      ? `无 ${pack?.direct} 直连离线模型，已按「${languageName(effectiveSource)} → 英语 → ${languageName(target)}」桥接生成参考`
      : pack?.installed
        ? `本机已缓存 Google ${pack.direct} 离线包`
        : `尚未下载 Google ${pack?.direct ?? toGooglePair(effectiveSource, target)} 离线包`
    const callOnce = async (chunk: string, toLang: string, key: string) => {
      if (cache[key]) return cache[key]
      const value = await api.uapiTranslate({ text: chunk, toLang: toUapiCode(toLang), apiKey: settings.uapiKey })
      onCacheEntry?.(key, value)
      return value
    }
    try {
      output = await translateSegments(protectedInput.text, async chunk => {
        if (bridge) {
          const firstKey = `google-bridge|${effectiveSource}|en|${chunk}`
          const middle = await callOnce(chunk, 'en', firstKey)
          const secondKey = `google-bridge|en|${target}|${middle}`
          return callOnce(middle, target, secondKey)
        }
        const key = `uapi-text|${effectiveSource}|${target}|${chunk}`
        return callOnce(chunk, target, key)
      })
      engine = 'google-local'
      warning = hint
    } catch (error) {
      const reason = error instanceof Error ? error.message : '网络不可用'
      warning = `${hint}；在线生成失败（${reason.slice(0, 48)}），已切换内置离线词典`
      output = await translateSegments(protectedInput.text, segment => offlineWithBridge(segment, effectiveSource, target))
      engine = 'offline'
    }
  } else {
    // UAPI 标准多语言文本翻译，失败时降级内置离线词典
    try {
      output = await translateSegments(protectedInput.text, async chunk => {
        const key = `uapi-text|${effectiveSource}|${target}|${chunk}`
        if (cache[key]) return cache[key]
        const value = await api.uapiTranslate({
          text: chunk,
          toLang: toUapiCode(target),
          apiKey: settings.uapiKey,
        })
        onCacheEntry?.(key, value)
        return value
      })
      engine = 'uapi-text'
    } catch (error) {
      const reason = error instanceof Error ? error.message : '网络不可用'
      warning = `UAPI 在线参考暂不可用（${reason.slice(0, 60)}），已切换内置离线词典`
      output = await translateSegments(protectedInput.text, segment => offlineWithBridge(segment, effectiveSource, target))
      engine = 'offline'
    }
  }

  return { text: restoreGlossary(output, protectedInput.markers), engine, warning }
}
