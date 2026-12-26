import type { LangCode } from './types'

export interface LanguageOption {
  code: LangCode
  name: string
  native: string
}

const defaults: LanguageOption[] = [
  { code: 'auto', name: '自动检测', native: 'Auto' },
  { code: 'zh-CN', name: '简体中文', native: '中文' },
  { code: 'en', name: '英语', native: 'English' },
  { code: 'ja', name: '日语', native: '日本語' },
  { code: 'ko', name: '韩语', native: '한국어' },
  { code: 'fr', name: '法语', native: 'Français' },
  { code: 'de', name: '德语', native: 'Deutsch' },
  { code: 'es', name: '西班牙语', native: 'Español' },
  { code: 'ru', name: '俄语', native: 'Русский' },
  { code: 'pt', name: '葡萄牙语', native: 'Português' },
  { code: 'it', name: '意大利语', native: 'Italiano' },
  { code: 'ar', name: '阿拉伯语', native: 'العربية' },
  { code: 'nl', name: '荷兰语', native: 'Nederlands' },
  { code: 'pl', name: '波兰语', native: 'Polski' },
  { code: 'tr', name: '土耳其语', native: 'Türkçe' },
  { code: 'vi', name: '越南语', native: 'Tiếng Việt' },
  { code: 'th', name: '泰语', native: 'ไทย' },
  { code: 'id', name: '印尼语', native: 'Bahasa Indonesia' },
  { code: 'sv', name: '瑞典语', native: 'Svenska' },
  { code: 'uk', name: '乌克兰语', native: 'Українська' },
]

/** 启动时由 UAPI /api/v1/ai/translate/languages 动态补全，原地更新以保留既有引用。 */
export const languages: LanguageOption[] = [...defaults]

export function setRemoteLanguages(list: Array<{ code: string; name: string; native?: string }>) {
  if (!Array.isArray(list) || list.length < 2) return
  const seen = new Set<string>(['auto'])
  const merged: LanguageOption[] = [{ ...defaults[0] }]
  const customNames: Record<string, string> = {
    'zh': '中文（通用）', 'zh-CN': '简体中文', 'zh-TW': '繁体中文',
    'en': '英语', 'ja': '日语', 'ko': '韩语', 'fr': '法语', 'de': '德语',
    'es': '西班牙语', 'ru': '俄语', 'pt': '葡萄牙语', 'it': '意大利语',
    'ar': '阿拉伯语', 'nl': '荷兰语', 'pl': '波兰语', 'tr': '土耳其语',
    'vi': '越南语', 'th': '泰语', 'id': '印尼语', 'sv': '瑞典语', 'uk': '乌克兰语',
  }
  // 先放入本机常用语言，再补齐 UAPI 返回的小语种
  for (const lang of defaults.slice(1)) {
    if (seen.has(lang.code)) continue
    seen.add(lang.code)
    merged.push({ ...lang })
  }
  for (const lang of list) {
    if (!lang.code || seen.has(lang.code)) continue
    seen.add(lang.code)
    merged.push({
      code: lang.code,
      name: customNames[lang.code] || lang.name,
      native: lang.native || lang.name,
    })
  }
  languages.splice(0, languages.length, ...merged)
}

export const languageName = (code: LangCode) =>
  languages.find(item => item.code === code)?.name ?? code

export function detectLanguage(text: string): Exclude<LangCode, 'auto'> {
  if (/[\u3040-\u30ff]/.test(text)) return 'ja'
  if (/[\uac00-\ud7af]/.test(text)) return 'ko'
  if (/[\u4e00-\u9fff]/.test(text)) return 'zh-CN'
  if (/[\u0400-\u04ff]/.test(text)) return 'ru'
  if (/[\u0600-\u06ff]/.test(text)) return 'ar'
  if (/[\u0e00-\u0e7f]/.test(text)) return 'th'
  return 'en'
}

/** UAPI 语言代码：zh-CN 等保持原样，auto 按检测结果转成具体语种。 */
export function toUapiCode(code: LangCode): string {
  return code === 'auto' ? 'en' : code
}

/** Google 离线包语言对使用两字母/三字母代码（如 en_zh、zh_en）。 */
export function toGooglePair(source: LangCode, target: LangCode): string {
  const norm = (code: LangCode) => {
    const base = String(code || '').toLowerCase().split(/[-_]/)[0]
    return base || 'en'
  }
  return `${norm(source === 'auto' ? detectLanguage('Hello') : source)}_${norm(target)}`
}
