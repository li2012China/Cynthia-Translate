// 桌面主进程直连 UAPI（无浏览器跨域限制）
// 在线参考：POST /api/v1/translate/text、POST /api/v1/ai/translate
// 语言/风格/场景：GET /api/v1/ai/translate/languages
// 词典与发音：GET /api/v1/dictionary/lookup*

const BASE = 'https://uapis.cn'

async function uapiRequest(pathname, {
  method = 'GET',
  query = {},
  body,
  apiKey = '',
  timeoutMs = 25000,
} = {}) {
  const url = new URL(pathname, BASE)
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      url.searchParams.set(key, String(value))
    }
  }
  const headers = {
    Accept: 'application/json, audio/*;q=0.9, */*;q=0.8',
    'User-Agent': 'CynthiaTranslate/1.0 (Desktop)',
  }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const key = String(apiKey || '').trim()
  if (key) headers.Authorization = key.startsWith('Bearer ') ? key : `Bearer ${key}`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url.toString(), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
    const buffer = Buffer.from(await response.arrayBuffer())
    const contentType = response.headers.get('content-type') || ''
    let data = null
    if (buffer.length && contentType.includes('json')) {
      try { data = JSON.parse(buffer.toString('utf8')) } catch { data = null }
    }
    return { status: response.status, ok: response.ok, data, buffer, contentType }
  } finally {
    clearTimeout(timer)
  }
}

/** 标准文本翻译：POST /api/v1/translate/text?to_lang=xxx，body { text } */
async function translateTextUapi({ text, toLang, apiKey }) {
  const result = await uapiRequest('/api/v1/translate/text', {
    method: 'POST',
    query: { to_lang: toLang },
    body: { text },
    apiKey,
  })
  if (!result.ok) throw new Error(result.data?.message || `UAPI 翻译返回 ${result.status}`)
  const translated = String(result.data?.translate ?? '').trim()
  if (!translated) throw new Error('UAPI 翻译未返回译文')
  return translated
}

/** AI 智能翻译：POST /api/v1/ai/translate?target_lang=xxx */
async function aiTranslateUapi({ text, targetLang, sourceLang, style, context, preserveFormat, apiKey }) {
  const body = { text }
  if (sourceLang && sourceLang !== 'auto') body.source_lang = sourceLang
  if (style) body.style = style
  if (context) body.context = context
  if (typeof preserveFormat === 'boolean') body.preserve_format = preserveFormat
  const result = await uapiRequest('/api/v1/ai/translate', {
    method: 'POST',
    query: { target_lang: targetLang },
    body,
    apiKey,
    timeoutMs: 40000,
  })
  if (!result.ok) {
    throw new Error(result.data?.error || result.data?.message || `UAPI AI 翻译返回 ${result.status}`)
  }
  const translated = String(result.data?.data?.translated_text ?? '').trim()
  if (!translated) throw new Error('UAPI AI 翻译未返回译文')
  return translated
}

async function fetchAiTranslateConfig(apiKey) {
  const result = await uapiRequest('/api/v1/ai/translate/languages', { apiKey })
  if (!result.ok) throw new Error(`获取语言列表失败（${result.status}）`)
  return result.data?.data ?? {}
}

async function lookupWordUapi({ word, lang = 'en', apiKey }) {
  return uapiRequest('/api/v1/dictionary/lookup', {
    query: { word, lang },
    apiKey,
    timeoutMs: 15000,
  })
}

async function fetchAudioUapi({ audioPath, apiKey }) {
  const result = await uapiRequest(audioPath, { apiKey, timeoutMs: 15000 })
  if (!result.ok || !result.buffer.length) return null
  const mime = result.contentType.split(';')[0] || 'audio/mpeg'
  return `data:${mime};base64,${result.buffer.toString('base64')}`
}

module.exports = {
  uapiRequest,
  translateTextUapi,
  aiTranslateUapi,
  fetchAiTranslateConfig,
  lookupWordUapi,
  fetchAudioUapi,
}
