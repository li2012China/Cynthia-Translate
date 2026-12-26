import type { Project } from './types'

export type TimedFormat = 'srt' | 'ass' | 'vtt' | 'lrc'
export type ProjectFormat = 'text' | TimedFormat

/** 带时间轴或序号的文件结构元数据，保证导出后仍是合法的同格式文件。 */
export interface TimedMeta {
  format: TimedFormat
  /** 单元之间的分隔符：SRT/VTT 为空行，ASS/LRC 为换行。 */
  separator: '\n' | '\n\n'
  /** 文件头（WEBVTT、ASS 脚本信息与样式、LRC 元数据/JSON 行）。 */
  header: string
  /** 每个单元的前缀（序号+时间轴 / Dialogue 字段 / LRC 时间戳），与单元一一对应。 */
  prefixes: string[]
  /** 单元内部换行写法：ASS 用 \N，其余用 \n。 */
  lineBreak: '\n' | '\\N'
}

export interface ParsedTimed {
  source: string
  timed: TimedMeta
}

const clean = (text: string) => text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
const trimTrailingNewlines = (text: string) => text.replace(/\n+$/, '')

export function formatFromName(name: string): ProjectFormat {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  return ext === 'srt' || ext === 'ass' || ext === 'vtt' || ext === 'lrc' ? ext : 'text'
}

/** 按单元的原始分隔符拆分，保留单元内部换行。 */
export function splitUnits(text: string, meta: TimedMeta): string[] {
  return text.split(meta.separator)
}

export function joinUnits(units: string[], meta: TimedMeta): string {
  return units.join(meta.separator)
}

function parseSrt(text: string): ParsedTimed | null {
  const timeRe = /^\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}/
  const headers: string[] = []
  const prefixes: string[] = []
  const sources: string[] = []
  for (const block of text.split(/\n\s*\n/)) {
    const lines = block.split('\n')
    const at = lines.findIndex(line => timeRe.test(line.trim()))
    if (at < 1 || !/^\d+$/.test(lines[at - 1].trim())) { headers.push(block); continue }
    prefixes.push(lines.slice(0, at + 1).join('\n'))
    sources.push(lines.slice(at + 1).join('\n'))
  }
  if (!prefixes.length) return null
  return {
    source: sources.join('\n\n'),
    timed: { format: 'srt', separator: '\n\n', header: headers.join('\n\n'), prefixes, lineBreak: '\n' },
  }
}

function parseVtt(text: string): ParsedTimed | null {
  const timeRe = /^(?:\d{1,2}:)?\d{2}:\d{2}\.\d{1,3}\s*-->\s*(?:\d{1,2}:)?\d{2}:\d{2}\.\d{1,3}/
  const headers: string[] = []
  const prefixes: string[] = []
  const sources: string[] = []
  for (const block of text.split(/\n\s*\n/)) {
    const lines = block.split('\n')
    const at = lines.findIndex(line => timeRe.test(line.trim()))
    if (at < 0) { headers.push(block); continue }
    prefixes.push(lines.slice(0, at + 1).join('\n'))
    sources.push(lines.slice(at + 1).join('\n'))
  }
  if (!prefixes.length) return null
  return {
    source: sources.join('\n\n'),
    timed: { format: 'vtt', separator: '\n\n', header: headers.join('\n\n'), prefixes, lineBreak: '\n' },
  }
}

function parseAss(text: string): ParsedTimed | null {
  const headerLines: string[] = []
  const prefixes: string[] = []
  const sources: string[] = []
  for (const line of text.split('\n')) {
    if (!/^\s*Dialogue\s*:/i.test(line)) { headerLines.push(line); continue }
    let comma = -1
    for (let i = 0; i < 9; i += 1) {
      comma = line.indexOf(',', comma + 1)
      if (comma < 0) break
    }
    if (comma < 0) { headerLines.push(line); continue }
    // ASS 内部换行保留 \N 字面量，避免与按行拆分单元的分隔符 \n 冲突。
    prefixes.push(line.slice(0, comma + 1))
    sources.push(line.slice(comma + 1))
  }
  if (!prefixes.length) return null
  return {
    source: sources.join('\n'),
    timed: { format: 'ass', separator: '\n', header: headerLines.join('\n'), prefixes, lineBreak: '\\N' },
  }
}

function parseLrc(text: string): ParsedTimed | null {
  const tagRe = /^\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/
  const headerLines: string[] = []
  const prefixes: string[] = []
  const sources: string[] = []
  for (const line of text.split('\n')) {
    const tags: string[] = []
    let rest = line
    let match = rest.match(tagRe)
    while (match) {
      tags.push(match[0])
      rest = rest.slice(match[0].length)
      match = rest.match(tagRe)
    }
    if (tags.length) {
      prefixes.push(tags.join(''))
      sources.push(rest)
    } else {
      headerLines.push(line)
    }
  }
  if (!prefixes.length) return null
  return {
    source: sources.join('\n'),
    timed: { format: 'lrc', separator: '\n', header: headerLines.join('\n'), prefixes, lineBreak: '\n' },
  }
}

/** 按扩展名解析 SRT/ASS/VTT/LRC；无法识别出有效单元时返回 null，回退整篇文档。 */
export function parseTimedFile(text: string, format: ProjectFormat): ParsedTimed | null {
  const normalized = clean(text)
  if (format === 'srt') return parseSrt(normalized)
  if (format === 'vtt') return parseVtt(normalized)
  if (format === 'ass') return parseAss(normalized)
  if (format === 'lrc') return parseLrc(normalized)
  return null
}

/** 用人工译文重建同格式文件；未译单元保留原文以便播放，对照模式把原文与译文上下并列。 */
export function serializeTimedFile(project: Project, mode: 'translation' | 'bilingual'): string {
  const meta = project.timed
  if (!meta) return mode === 'translation' ? project.translation : project.source
  const sources = splitUnits(project.source, meta)
  const translations = splitUnits(project.translation, meta)
  const count = Math.max(sources.length, translations.length)
  const body: string[] = []
  const nl = meta.format === 'ass' ? '\\N' : '\n'
  const prefixNeedsNewline = meta.format === 'srt' || meta.format === 'vtt'
  for (let index = 0; index < count; index += 1) {
    const source = sources[index] ?? ''
    const target = translations[index] ?? ''
    let text: string
    if (mode === 'bilingual') text = target.trim() ? [source, target].join(nl) : source
    else text = target.trim() ? target : source
    const prefix = meta.prefixes[index] ?? ''
    body.push(prefix ? `${prefix}${prefixNeedsNewline ? nl : ''}${text}` : text)
  }
  const header = trimTrailingNewlines(meta.header)
  const blocks = [header, ...body].filter(Boolean)
  return `${blocks.join(meta.separator)}\n`
}

export function exportExtension(project: Project): string {
  return project.timed?.format ?? 'txt'
}
