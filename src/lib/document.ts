import type { TimedFormat, TimedMeta } from './timed'
import type { Project } from './types'

/** 旧版（v4 及以前）把文档切成逐句片段保存，迁移时把它们拼回整篇。 */
interface LegacySegment {
  source?: string
  translation?: string
  reference?: string
  note?: string
}
export type LegacyProject = Partial<Project> & { segments?: LegacySegment[] }

const clean = (value: unknown): string =>
  typeof value === 'string' ? value.replace(/\r\n?/g, '\n') : ''

const trimTail = (value: string): string => value.replace(/\n+$/, '')

const timedFormats: TimedFormat[] = ['srt', 'ass', 'vtt', 'lrc']

function normalizeTimed(raw: unknown): TimedMeta | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const item = raw as Partial<TimedMeta>
  if (!timedFormats.includes(item.format as TimedFormat) || !Array.isArray(item.prefixes)) return undefined
  const format = item.format as TimedFormat
  return {
    format,
    separator: item.separator === '\n\n' ? '\n\n' : '\n',
    header: clean(item.header),
    prefixes: item.prefixes.map(clean),
    lineBreak: format === 'ass' ? '\\N' : '\n',
  }
}

/** 旧项目 → 整篇文档；优先用片段重拼，保证已写内容一字不丢。 */
export function normalizeProject(raw: LegacyProject, defaults?: Partial<Project>): Project {
  const segments = Array.isArray(raw.segments) ? raw.segments : []
  let source = clean(raw.source)
  let translation = clean(raw.translation)
  let reference = clean(raw.reference)
  let note = clean(raw.note)

  if (segments.length) {
    source = trimTail(segments.map(item => clean(item.source)).join('\n\n'))
    translation = trimTail(segments.map(item => clean(item.translation)).join('\n\n'))
    if (!reference.trim()) {
      const refs = segments.map(item => clean(item.reference).trim()).filter(Boolean)
      if (refs.length) reference = refs.join('\n\n')
    }
    if (!note.trim()) {
      const notes = segments.map(item => clean(item.note).trim()).filter(Boolean)
      if (notes.length) note = notes.join('\n')
    }
  }

  return {
    id: raw.id ?? defaults?.id ?? crypto.randomUUID(),
    name: raw.name ?? defaults?.name ?? '未命名文档',
    source,
    translation,
    reference: reference || undefined,
    note: note || undefined,
    timed: normalizeTimed(raw.timed),
    group: raw.group === 'workspace' ? 'workspace' : 'recent',
    archived: Boolean(raw.archived),
    srcLang: raw.srcLang ?? 'en',
    tgtLang: raw.tgtLang ?? 'zh-CN',
    createdAt: raw.createdAt ?? Date.now(),
    updatedAt: raw.updatedAt ?? Date.now(),
  }
}

/** 中文按字、西文按词统计，供文档顶部的字数提示使用。 */
export function countWords(text: string): number {
  const cjk = (text.match(/[\u3400-\u9fff]/g) ?? []).length
  const words = (text
    .replace(/[\u3400-\u9fff]/g, ' ')
    .match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? []).length
  return cjk + words
}

/** 导出对照稿：按行把整篇原文与整篇译文并排，不改变编辑单位。 */
export function bilingualText(project: Project): string {
  const sources = project.source.split('\n')
  const targets = project.translation.split('\n')
  const lines = Math.max(sources.length, targets.length)
  const body: string[] = []
  for (let index = 0; index < lines; index += 1) {
    const source = sources[index] ?? ''
    const target = targets[index] ?? ''
    if (!source.trim() && !target.trim()) continue
    body.push(`[${String(body.length + 1).padStart(2, '0')}] 原文：${source}\n     译文：${target || '（未译）'}`)
  }
  const divider = '='.repeat(Math.max(8, project.name.length))
  return `${project.name} · 原文/人工译文对照\n${divider}\n\n${body.join('\n\n')}\n`
}
