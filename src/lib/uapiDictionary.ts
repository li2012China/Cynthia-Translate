import { desktopAPI } from './desktop'
import type { DictionaryEntry } from './dictionary'

/** UAPI /api/v1/dictionary/lookup 返回结构（字段按需省略）。 */
export interface UapiPhonetic {
  text?: string
  audio?: string
}
export interface UapiDefinition {
  part_of_speech?: string
  meaning: string
}
export interface UapiEnglishDefinition {
  part_of_speech?: string
  definition: string
  examples?: string[]
}
export interface UapiWordForm {
  name: string
  value: string
}
export interface UapiPhrase {
  phrase: string
  meaning: string
}
export interface UapiSynonym {
  part_of_speech?: string
  meaning?: string
  words: string[]
}
export interface UapiExample {
  source: string
  translation: string
}
export interface UapiEntry {
  word: string
  language?: string
  phonetics?: { uk?: UapiPhonetic; us?: UapiPhonetic }
  exam_tags?: string[]
  definitions?: UapiDefinition[]
  english_definitions?: UapiEnglishDefinition[]
  word_forms?: UapiWordForm[]
  phrases?: UapiPhrase[]
  synonyms?: UapiSynonym[]
  examples?: UapiExample[]
}

export interface UapiLookupResult {
  entry: UapiEntry
  cached: boolean
}

export type UapiErrorKind = 'unsupported' | 'not-found' | 'rate-limited' | 'network'

export class UapiLookupError extends Error {
  kind: UapiErrorKind
  constructor(kind: UapiErrorKind, message: string) {
    super(message)
    this.name = 'UapiLookupError'
    this.kind = kind
  }
}

const CACHE_KEY = 'cynthia.uapi.dictionary.v1'
const CACHE_TTL = 7 * 24 * 60 * 60 * 1000
const CACHE_LIMIT = 300

interface CachedItem {
  entry: UapiEntry
  at: number
}

let cache: Record<string, CachedItem> | null = null

function readCache(): Record<string, CachedItem> {
  if (cache) return cache
  try {
    const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') as Record<string, CachedItem>
    cache = parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    cache = {}
  }
  return cache
}

function writeCache(key: string, entry: UapiEntry) {
  const items = readCache()
  items[key] = { entry, at: Date.now() }
  const keys = Object.keys(items)
  if (keys.length > CACHE_LIMIT) {
    for (const old of keys.sort((a, b) => items[a].at - items[b].at).slice(0, keys.length - CACHE_LIMIT)) {
      delete items[old]
    }
  }
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(items)) } catch { /* 忽略配额限制 */ }
}

export function clearUapiDictionaryCache() {
  cache = {}
  try { localStorage.removeItem(CACHE_KEY) } catch { /* 忽略 */ }
}

function cleanWord(word: string): string {
  return word.trim().replace(/^[^\w\u4e00-\u9fff]+|[^\w\u4e00-\u9fff]+$/g, '')
}

/** 桌面主进程直连 UAPI 查询词条；命中本地缓存不消耗 API 额度。 */
export async function lookupUapiWord(
  word: string,
  options: { apiKey?: string; signal?: AbortSignal } = {},
): Promise<UapiLookupResult> {
  const clean = cleanWord(word)
  if (!clean) throw new UapiLookupError('unsupported', '请输入要查询的单词')
  if (!/^[A-Za-z][A-Za-z\s'-]*$/.test(clean) || clean.length > 64) {
    throw new UapiLookupError('unsupported', 'UAPI 词典仅支持英文单词查询')
  }
  const key = clean.toLowerCase()
  const hit = readCache()[key]
  if (hit && Date.now() - hit.at < CACHE_TTL) return { entry: hit.entry, cached: true }

  const api = desktopAPI()
  if (!api) throw new UapiLookupError('network', '请在桌面应用中运行')
  let response: Awaited<ReturnType<typeof api.uapiDictionary>>
  try {
    response = await api.uapiDictionary({ word: clean, lang: 'en', apiKey: options.apiKey })
  } catch (error) {
    throw new UapiLookupError('network', error instanceof Error ? error.message : '无法连接在线词典')
  }

  if (response.status === 429) throw new UapiLookupError('rate-limited', '查询过于频繁，请稍后再试')
  if (response.status === 404) throw new UapiLookupError('not-found', '在线词典未收录该词')
  if (!response.ok) throw new UapiLookupError('network', `在线词典暂不可用（${response.status}）`)

  const data = (response.data ?? {}) as { found?: boolean; entry?: UapiEntry; message?: string }
  if (!data.found || !data.entry) throw new UapiLookupError('not-found', data.message || '在线词典未收录该词')

  writeCache(key, data.entry)
  return { entry: data.entry, cached: false }
}

/** 通过本机主进程获取 UAPI 签名发音，返回可播放的 data URL。 */
export async function resolveUapiAudio(audio?: string, apiKey = ''): Promise<string | null> {
  if (!audio) return null
  if (/^https?:\/\//i.test(audio) || audio.startsWith('data:')) return audio
  const api = desktopAPI()
  if (!api) return null
  try {
    return await api.uapiAudio({ audioPath: audio, apiKey })
  } catch {
    return null
  }
}

const POS_PREFIX = /^(n\.|v\.|vt\.|vi\.|adj\.|adv\.|prep\.|conj\.|pron\.|art\.|int\.|aux\.|num\.)\s*/i

export function splitMeaning(meaning: string): { pos: string; text: string } {
  const match = meaning.match(POS_PREFIX)
  if (!match) return { pos: '', text: meaning.trim() }
  return { pos: match[1], text: meaning.slice(match[0].length).trim() }
}

/** 供「设为术语」使用的首选中文译法。 */
export function primaryMeaning(entry: UapiEntry): string {
  const first = entry.definitions?.[0]?.meaning
  if (!first) return ''
  return splitMeaning(first).text.split(/[；;]/)[0].trim()
}

/** 将在线词条转换为通用词典条目，便于与内置词典统一展示。 */
export function toDictionaryEntry(entry: UapiEntry): DictionaryEntry {
  const uk = entry.phonetics?.uk?.text
  const us = entry.phonetics?.us?.text
  const phonetic = [uk && `/${uk}/`, us && us !== uk ? `美 /${us}/` : ''].filter(Boolean).join(' ') || undefined
  const pos = [...new Set((entry.definitions ?? []).map(item => item.part_of_speech || splitMeaning(item.meaning).pos).filter(Boolean))].join('/')
  return {
    word: entry.word,
    meaning: (entry.definitions ?? []).map(item => splitMeaning(item.meaning).text).join('；'),
    pos: pos || undefined,
    phonetic,
  }
}
