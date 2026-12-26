// Google 翻译离线语言包「本机按需下载管理器」
// 模型权重仅从 dl.google.com 下载到本机 userData 目录，绝不打包进安装包或随应用分发。
// 下载链路（来自 APK 静态分析）：manifest.pb -> package_profile/*.pb.zlib -> 语言对模型文件/*.zlib

const { createHash } = require('node:crypto')
const { mkdir, readFile, readdir, rename, rm, stat, writeFile } = require('node:fs/promises')
const path = require('node:path')
const { inflateSync } = require('node:zlib')

const MANIFEST_URL = 'https://dl.google.com/translate/offline/manifest/gtr/prod/manifest.pb'
const FALLBACK_PROFILE = 'https://dl.google.com/translate/offline/package_profile/8/5/0/translate_premium.pb.zlib'
const PROFILE_TTL = 24 * 60 * 60 * 1000
const UA = 'com.google.android.apps.translate/10.47.83 (CynthiaTranslate local pack fetch)'

let baseDir = ''
let profileCache = null
const activeDownloads = new Set()

function initGooglePacks(dir) { baseDir = dir }
function packsDir() { return path.join(baseDir, 'packs') }
function cachePath() { return path.join(baseDir, 'profile-cache.json') }
function safePair(pair) {
  return /^[a-z]{2,3}(?:_[a-z]{2,3})?$/i.test(pair || '') ? pair.toLowerCase() : ''
}

async function fetchBinary(url, timeoutMs = 90000, onChunk = null, signal = null) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const abort = () => controller.abort()
  if (signal) {
    if (signal.aborted) controller.abort()
    else signal.addEventListener('abort', abort, { once: true })
  }
  try {
    const response = await fetch(url, { headers: { 'User-Agent': UA }, signal: controller.signal })
    if (!response.ok) throw new Error(`下载失败 HTTP ${response.status}：${url}`)
    const total = Number(response.headers.get('content-length') || 0)
    let received = 0
    const chunks = []
    if (response.body) {
      const reader = response.body.getReader()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(Buffer.from(value))
        received += value.length
        if (onChunk) onChunk(received, total)
      }
    } else {
      const buf = Buffer.from(await response.arrayBuffer())
      chunks.push(buf)
      received = buf.length
    }
    return Buffer.concat(chunks)
  } finally {
    clearTimeout(timer)
    if (signal) signal.removeEventListener('abort', abort)
  }
}

function extractUrls(buffer) {
  const text = buffer.toString('latin1')
  const matches = text.match(/https:\/\/dl\.google\.com\/[^\x00-\x20"'<>]{8,260}/g) || []
  return [...new Set(matches.map(u => u.replace(/[\\\]}]+$/, '')))]
}

async function resolveProfileUrl() {
  try {
    const manifest = await fetchBinary(MANIFEST_URL, 25000)
    const profiles = extractUrls(manifest).filter(u => u.includes('/package_profile/') && u.endsWith('.pb.zlib'))
    if (profiles.length) {
      profiles.sort((a, b) => {
        const va = a.match(/\/(\d+)\/(\d+)\/(\d+)\//)?.slice(1).map(Number) ?? [0, 0, 0]
        const vb = b.match(/\/(\d+)\/(\d+)\/(\d+)\//)?.slice(1).map(Number) ?? [0, 0, 0]
        for (let i = 2; i >= 0; i--) if (va[i] !== vb[i]) return vb[i] - va[i]
        return b.length - a.length
      })
      return { url: profiles.find(u => u.includes('premium')) || profiles[0], source: 'manifest.pb' }
    }
  } catch { /* 回退到已验证地址 */ }
  return { url: FALLBACK_PROFILE, source: 'fallback' }
}

async function loadProfile(force = false) {
  await mkdir(baseDir, { recursive: true })
  if (!force && profileCache && Date.now() - profileCache.at < PROFILE_TTL) return profileCache
  if (!force) try {
    const saved = JSON.parse(await readFile(cachePath(), 'utf8'))
    if (saved?.at && Date.now() - saved.at < PROFILE_TTL && saved.catalog) {
      profileCache = saved
      return saved
    }
  } catch { /* 无缓存 */ }

  const resolved = await resolveProfileUrl()
  const compressed = await fetchBinary(resolved.url, 90000)
  const raw = inflateSync(compressed)
  const urls = extractUrls(raw)
  const catalog = new Map()
  // 语言对目录统一形如 /en_zh/，兼容 nmt/8/2/premium/... 与 dictionary/7/0/... 两种层级
  const pairPattern = /\/([a-z]{2,3}_[a-z]{2,3})\//
  for (const url of urls) {
    const match = url.match(pairPattern)
    if (!match) continue
    const pair = safePair(match[1])
    if (!pair) continue
    const list = catalog.get(pair) || []
    const filename = url.split('/').pop()
    list.push({
      url,
      filename,
      kind: url.includes('/dictionary/') ? 'dictionary' : url.includes('/nmt/') ? 'nmt' : 'pbmt',
      target: filename.endsWith('.zlib') ? filename.slice(0, -5) : filename,
    })
    catalog.set(pair, list)
  }
  const payload = {
    at: Date.now(),
    profileUrl: resolved.url,
    profileSource: resolved.source,
    profileBytes: compressed.length,
    totalUrls: urls.length,
    catalog: Object.fromEntries([...catalog.entries()].map(([pair, files]) => [pair, files])),
  }
  profileCache = payload
  await writeFile(cachePath(), JSON.stringify(payload), 'utf8')
  return payload
}

async function getGoogleCatalog(options = {}) {
  const profile = await loadProfile(Boolean(options.refresh))
  const installed = await listInstalledPacks()
  const pairs = Object.keys(profile.catalog).sort()
  return {
    profileUrl: profile.profileUrl,
    profileSource: profile.profileSource,
    profileBytes: profile.profileBytes,
    cacheDir: baseDir,
    installed,
    pairs: pairs.map(pair => ({
      pair,
      files: profile.catalog[pair].length,
      installed: Boolean(installed[pair]),
      kinds: [...new Set(profile.catalog[pair].map(f => f.kind))],
    })),
  }
}

async function listInstalledPacks() {
  const result = {}
  try {
    const entries = await readdir(packsDir(), { withFileTypes: true })
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      const pair = safePair(entry.name)
      if (!pair) continue
      try {
        const meta = JSON.parse(await readFile(path.join(packsDir(), pair, 'pack.json'), 'utf8'))
        result[pair] = {
          pair,
          files: meta.files?.length || 0,
          totalBytes: meta.totalBytes || 0,
          downloadedAt: meta.downloadedAt || 0,
          profileUrl: meta.profileUrl,
        }
      } catch { /* 未完成目录忽略 */ }
    }
  } catch { /* 目录不存在 */ }
  return result
}

async function downloadGooglePack(pairRaw, onProgress = null, signal = null) {
  const pair = safePair(pairRaw)
  if (!pair) throw new Error('语言对代码无效')
  const profile = await loadProfile(false)
  const files = profile.catalog[pair]
  if (!files?.length) throw new Error(`配置中没有 ${pair} 的离线模型`)

  const targetDir = path.join(packsDir(), pair)
  await mkdir(targetDir, { recursive: true })
  const records = []
  let totalBytes = 0
  const concurrency = 2
  let cursor = 0
  let doneCount = 0

  async function worker() {
    for (;;) {
      const index = cursor++
      if (index >= files.length) return
      if (signal?.aborted) throw new Error('下载已取消')
      const item = files[index]
      const finalPath = path.join(targetDir, item.target)
      const partPath = `${finalPath}.part`
      let raw = null
      try {
        const current = await stat(finalPath)
        if (current.size > 0) raw = await readFile(finalPath)
      } catch { /* 需要下载 */ }
      if (!raw) {
        const compressed = await fetchBinary(item.url, 120000, (received, expected) => {
          onProgress?.({ pair, file: item.target, index: index + 1, total: files.length, received, expected, doneCount })
        }, signal)
        raw = item.filename.endsWith('.zlib') ? inflateSync(compressed) : compressed
        await writeFile(partPath, raw)
        await rename(partPath, finalPath)
      }
      records.push({
        url: item.url,
        filename: item.target,
        bytes: raw.length,
        sha256: createHash('sha256').update(raw).digest('hex'),
        kind: item.kind,
      })
      totalBytes += raw.length
      doneCount++
      onProgress?.({ pair, file: item.target, index: index + 1, total: files.length, doneCount, completed: true })
    }
  }

  activeDownloads.add(pair)
  try {
    await Promise.all(Array.from({ length: Math.min(concurrency, files.length) }, () => worker()))
    const meta = { pair, profileUrl: profile.profileUrl, downloadedAt: Date.now(), totalBytes, files: records }
    await writeFile(path.join(targetDir, 'pack.json'), JSON.stringify(meta, null, 2), 'utf8')
    return meta
  } catch (error) {
    try {
      for (const name of await readdir(targetDir)) {
        if (name.endsWith('.part')) await rm(path.join(targetDir, name), { force: true })
      }
    } catch { /* 忽略 */ }
    throw error
  } finally {
    activeDownloads.delete(pair)
  }
}

async function deleteGooglePack(pairRaw) {
  const pair = safePair(pairRaw)
  if (!pair) throw new Error('语言对代码无效')
  await rm(path.join(packsDir(), pair), { recursive: true, force: true })
  return true
}

async function clearGooglePacks() {
  await rm(packsDir(), { recursive: true, force: true })
  await mkdir(packsDir(), { recursive: true })
  return true
}

function normalizeLang(code) {
  const raw = String(code || 'en').toLowerCase()
  const base = raw.split(/[-_]/)[0]
  if (base === 'zh' || base === 'cmn') return 'zh'
  return /^[a-z]{2,3}$/.test(base) ? base : 'en'
}

/** 规划离线语言对路线：缺失直连模型时自动经英语桥接（如 de → en → zh）。 */
async function resolveOfflineRoute(source, target) {
  const installed = await listInstalledPacks()
  const src = normalizeLang(source === 'auto' ? 'en' : source)
  const tgt = normalizeLang(target)
  const direct = `${src}_${tgt}`
  const bridgeA = `${src}_en`
  const bridgeB = `en_${tgt}`
  let catalog = profileCache?.catalog ?? null
  if (!catalog) {
    try { catalog = JSON.parse(await readFile(cachePath(), 'utf8')).catalog } catch { /* 无缓存时按已安装包判定 */ }
  }
  catalog = catalog ?? {}
  const hasDirect = Boolean(catalog[direct]?.length || installed[direct])
  const hasBridgeA = Boolean(catalog[bridgeA]?.length || installed[bridgeA])
  const hasBridgeB = Boolean(catalog[bridgeB]?.length || installed[bridgeB])
  const viaBridge = src !== 'en' && tgt !== 'en' && src !== tgt && (!hasDirect || (hasBridgeA && hasBridgeB))
  return {
    source: src,
    target: tgt,
    direct,
    mode: viaBridge ? 'bridge' : 'direct',
    steps: viaBridge ? [bridgeA, bridgeB] : [direct],
    installed: {
      [direct]: Boolean(installed[direct]),
      [bridgeA]: Boolean(installed[bridgeA]),
      [bridgeB]: Boolean(installed[bridgeB]),
    },
    missing: viaBridge
      ? [bridgeA, bridgeB].filter(pair => !installed[pair])
      : [direct].filter(pair => !installed[pair]),
  }
}

module.exports = {
  initGooglePacks,
  getGoogleCatalog,
  listInstalledPacks,
  downloadGooglePack,
  deleteGooglePack,
  clearGooglePacks,
  resolveOfflineRoute,
  getActiveDownloads: () => [...activeDownloads],
}
