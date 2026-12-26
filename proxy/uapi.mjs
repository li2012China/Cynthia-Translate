// UAPI 查词接口同源代理：浏览器只访问本机 /uapi/*，由 Node 转发至 uapis.cn。
// uapis.cn 对跨域 /api/v1/* 强制要求 API Key（403 CORS_FORBIDDEN），
// 走本机代理后免 Key 即可使用访客额度；若配置 Key 则通过 Authorization 头转发。

const UPSTREAM = 'https://uapis.cn'
const ALLOWED_PREFIX = '/api/v1/dictionary/'
const TIMEOUT_MS = 12000

export async function handleUapiProxy(req, res) {
  const rawUrl = req.url || '/'
  const pathWithQuery = rawUrl.startsWith('/uapi') ? rawUrl.slice(5) : rawUrl
  const [pathname, search = ''] = pathWithQuery.split('?')

  if (!pathname.startsWith(ALLOWED_PREFIX)) {
    res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ code: 'PROXY_FORBIDDEN', message: '仅允许转发词典接口' }))
    return
  }

  const apiKey = String(req.headers['x-uapi-key'] || process.env.UAPI_KEY || '').trim()
  const headers = {
    Accept: req.headers.accept || 'application/json, audio/*;q=0.9, */*;q=0.8',
    'User-Agent': 'CynthiaTranslate/1.0 (+uapis-dictionary-proxy)',
  }
  if (apiKey) headers.Authorization = apiKey.startsWith('Bearer ') ? apiKey : `Bearer ${apiKey}`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const upstream = await fetch(`${UPSTREAM}${pathname}${search ? `?${search}` : ''}`, {
      method: 'GET',
      headers,
      signal: controller.signal,
    })
    clearTimeout(timer)
    const body = Buffer.from(await upstream.arrayBuffer())
    const outHeaders = {
      'Content-Type': upstream.headers.get('content-type') || 'application/json; charset=utf-8',
      'Cache-Control': 'private, max-age=600',
      'Access-Control-Allow-Origin': '*',
    }
    const rateLimit = upstream.headers.get('ratelimit')
    if (rateLimit) outHeaders['RateLimit'] = rateLimit
    res.writeHead(upstream.status, outHeaders)
    res.end(body)
  } catch (error) {
    clearTimeout(timer)
    const message = error?.name === 'AbortError' ? '查词服务响应超时' : '无法连接查词服务'
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' })
    res.end(JSON.stringify({ code: 'PROXY_ERROR', message }))
  }
}
