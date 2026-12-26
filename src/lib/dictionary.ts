import type { LangCode } from './types'

export interface DictionaryEntry {
  word: string
  meaning: string
  pos?: string
  phonetic?: string
}

/** 内置英汉词典：保留 Figma 原型中的词条，并扩展到日常与文学常用词。 */
const rawEntries: Array<[string, string, string?, string?]> = [
  ['hello', '你好；您好', 'int.', '/həˈloʊ/'],
  ['world', '世界；领域', 'n.', '/wɜːrld/'],
  ['hello, world!', '你好，世界！'],
  ['language', '语言', 'n.', '/ˈlæŋɡwɪdʒ/'],
  ['bridge', '桥梁；纽带', 'n.', '/brɪdʒ/'],
  ['culture', '文化', 'n.', '/ˈkʌltʃər/'],
  ['cultures', '文化（复数）', 'n.'],
  ['word', '单词；词语；话语', 'n.', '/wɜːrd/'],
  ['story', '故事；传说', 'n.', '/ˈstɔːri/'],
  ['moon', '月亮；月球', 'n.', '/muːn/'],
  ['shine', '照耀；发光', 'v.', '/ʃaɪn/'],
  ['shines', '照耀；发光', 'v.', '/ʃaɪnz/'],
  ['quiet', '安静的；宁静的', 'adj.', '/ˈkwaɪət/'],
  ['city', '城市', 'n.', '/ˈsɪti/'],
  ['welcome', '欢迎；受欢迎的', 'v./adj.', '/ˈwelkəm/'],
  ['library', '图书馆；藏书', 'n.', '/ˈlaɪbreri/'],
  ['thank you', '谢谢；感谢', 'int.'],
  ['read', '阅读；朗读', 'v.', '/riːd/'],
  ['reading', '阅读；读物', 'n./v.'],
  ['translate', '翻译；转化', 'v.', '/trænsˈleɪt/'],
  ['translation', '翻译；译文', 'n.', '/trænsˈleɪʃn/'],
  ['project', '项目；工程；方案', 'n.', '/ˈprɑːdʒekt/'],
  ['faithfulness', '信（忠实于原文）', 'n.'],
  ['expressiveness', '达（通顺畅达）', 'n.'],
  ['elegance', '雅（文辞优美）', 'n.'],

  // 常见虚词与高频词
  ['the', '这个；那个（定冠词）', 'art.'],
  ['a', '一个（不定冠词）', 'art.'],
  ['an', '一个（不定冠词）', 'art.'],
  ['and', '和；并且；而且', 'conj.'],
  ['or', '或者；否则', 'conj.'],
  ['but', '但是；不过', 'conj.'],
  ['of', '的；属于', 'prep.'],
  ['to', '到；向；为了', 'prep.'],
  ['in', '在……里；在……中', 'prep.'],
  ['on', '在……上；关于', 'prep.'],
  ['at', '在（某处/某时）', 'prep.'],
  ['for', '为了；给；持续', 'prep.'],
  ['with', '和……一起；用；带有', 'prep.'],
  ['from', '从；来自', 'prep.'],
  ['between', '在……之间', 'prep.'],
  ['over', '在……上方；越过', 'prep.'],
  ['under', '在……下面', 'prep.'],
  ['through', '穿过；通过', 'prep.'],
  ['about', '关于；大约', 'prep.'],
  ['into', '进入；变成', 'prep.'],
  ['is', '是', 'v.'],
  ['are', '是（复数）', 'v.'],
  ['was', '曾是', 'v.'],
  ['were', '曾是（复数）', 'v.'],
  ['be', '是；成为', 'v.'],
  ['been', '一直；曾是', 'v.'],
  ['am', '是', 'v.'],
  ['have', '有；已经', 'v.'],
  ['has', '有；已经', 'v.'],
  ['had', '曾有', 'v.'],
  ['do', '做；助动词', 'v.'],
  ['does', '做；助动词', 'v.'],
  ['did', '做过；助动词', 'v.'],
  ['will', '将要；会', 'aux.'],
  ['would', '将会；愿意', 'aux.'],
  ['can', '能够；可以', 'aux.'],
  ['could', '能够；可以（过去/委婉）', 'aux.'],
  ['should', '应该', 'aux.'],
  ['may', '可以；可能', 'aux.'],
  ['might', '可能；也许', 'aux.'],
  ['must', '必须；一定', 'aux.'],
  ['not', '不；没有', 'adv.'],
  ['yes', '是的', 'int.'],
  ['no', '不；没有', 'int.'],
  ['i', '我', 'pron.'],
  ['you', '你；您；你们', 'pron.'],
  ['he', '他', 'pron.'],
  ['she', '她', 'pron.'],
  ['it', '它', 'pron.'],
  ['we', '我们', 'pron.'],
  ['they', '他们；她们；它们', 'pron.'],
  ['my', '我的', 'pron.'],
  ['your', '你的；您的', 'pron.'],
  ['our', '我们的', 'pron.'],
  ['their', '他们的', 'pron.'],
  ['this', '这个；这', 'pron.'],
  ['that', '那个；那', 'pron.'],
  ['these', '这些', 'pron.'],
  ['those', '那些', 'pron.'],
  ['every', '每一个；每个', 'det.'],
  ['all', '全部；所有的', 'det.'],
  ['some', '一些；某些', 'det.'],
  ['any', '任何；一些', 'det.'],
  ['many', '许多', 'det.'],
  ['much', '许多；非常', 'det.'],
  ['more', '更多；更加', 'det.'],
  ['most', '最多；最', 'det.'],
  ['very', '非常；很', 'adv.'],
  ['too', '也；太', 'adv.'],
  ['so', '如此；所以', 'adv./conj.'],
  ['just', '刚刚；仅仅；正好', 'adv.'],
  ['now', '现在', 'adv.'],
  ['here', '这里；在这里', 'adv.'],
  ['there', '那里；在那里', 'adv.'],
  ['then', '然后；那时', 'adv.'],
  ['when', '什么时候；当……时', 'adv./conj.'],
  ['where', '哪里；在……的地方', 'adv./conj.'],
  ['why', '为什么', 'adv.'],
  ['how', '怎样；如何', 'adv.'],
  ['what', '什么', 'pron.'],
  ['who', '谁', 'pron.'],
  ['which', '哪一个；哪一些', 'pron.'],
  ['because', '因为', 'conj.'],
  ['if', '如果；是否', 'conj.'],

  // 名词、动词、形容词
  ['bridge between cultures', '文化之间的桥梁'],
  ['every word tells a story', '每个词都讲述着一个故事'],
  ['the moon shines over the quiet city', '月光洒在宁静的城市上空'],
  ['welcome to the library', '欢迎来到图书馆'],
  ['thank you for reading', '感谢阅读'],
  ['text', '文本；正文', 'n.'],
  ['sentence', '句子', 'n.'],
  ['paragraph', '段落', 'n.'],
  ['document', '文档；文件', 'n.'],
  ['dictionary', '词典；字典', 'n.'],
  ['glossary', '术语表；词汇表', 'n.'],
  ['term', '术语；词条', 'n.'],
  ['meaning', '含义；意义', 'n.'],
  ['expression', '表达；措辞', 'n.'],
  ['phrase', '短语；词组', 'n.'],
  ['note', '笔记；注释', 'n.'],
  ['notes', '笔记；注释', 'n.'],
  ['page', '页面；页', 'n.'],
  ['book', '书；书籍', 'n.'],
  ['author', '作者', 'n.'],
  ['reader', '读者', 'n.'],
  ['writer', '作者；作家', 'n.'],
  ['letter', '信；字母', 'n.'],
  ['article', '文章；冠词', 'n.'],
  ['poem', '诗；诗歌', 'n.'],
  ['poetry', '诗歌；诗意', 'n.'],
  ['art', '艺术；技艺', 'n.'],
  ['music', '音乐', 'n.'],
  ['light', '光；光线；轻的', 'n./adj.'],
  ['night', '夜晚', 'n.'],
  ['day', '白天；一天', 'n.'],
  ['morning', '早晨；上午', 'n.'],
  ['evening', '傍晚；晚上', 'n.'],
  ['time', '时间；次数', 'n.'],
  ['year', '年；年份', 'n.'],
  ['life', '生命；生活', 'n.'],
  ['worldwide', '全世界的', 'adj.'],
  ['heart', '心；核心', 'n.'],
  ['home', '家；家乡', 'n.'],
  ['road', '道路', 'n.'],
  ['path', '小路；路径', 'n.'],
  ['door', '门', 'n.'],
  ['window', '窗户；窗口', 'n.'],
  ['water', '水', 'n.'],
  ['fire', '火；火焰', 'n.'],
  ['star', '星星', 'n.'],
  ['stars', '繁星', 'n.'],
  ['sky', '天空', 'n.'],
  ['sea', '海；海洋', 'n.'],
  ['mountain', '山；山脉', 'n.'],
  ['river', '河流', 'n.'],
  ['garden', '花园', 'n.'],
  ['tree', '树', 'n.'],
  ['flower', '花', 'n.'],
  ['friend', '朋友', 'n.'],
  ['family', '家庭；家人', 'n.'],
  ['teacher', '老师；教师', 'n.'],
  ['student', '学生', 'n.'],
  ['work', '工作；作品；起作用', 'n./v.'],
  ['hope', '希望', 'n./v.'],
  ['dream', '梦想；梦', 'n./v.'],
  ['future', '未来', 'n.'],
  ['memory', '记忆；回忆', 'n.'],
  ['silence', '寂静；沉默', 'n.'],
  ['voice', '声音；嗓音', 'n.'],
  ['smile', '微笑', 'n./v.'],
  ['name', '名字；名称', 'n.'],
  ['idea', '想法；主意', 'n.'],
  ['truth', '真理；真相', 'n.'],
  ['beauty', '美；美感', 'n.'],
  ['freedom', '自由', 'n.'],
  ['peace', '和平；安宁', 'n.'],
  ['love', '爱；热爱', 'n./v.'],
  ['is a', '是一个'],
  ['tell', '告诉；讲述', 'v.'],
  ['tells', '告诉；讲述', 'v.'],
  ['speak', '说；讲；发言', 'v.'],
  ['say', '说；讲', 'v.'],
  ['says', '说；讲', 'v.'],
  ['listen', '听；倾听', 'v.'],
  ['write', '写；写作', 'v.'],
  ['writing', '写作；作品', 'n./v.'],
  ['learn', '学习；得知', 'v.'],
  ['understand', '理解；明白', 'v.'],
  ['know', '知道；了解', 'v.'],
  ['think', '思考；认为', 'v.'],
  ['believe', '相信', 'v.'],
  ['find', '找到；发现', 'v.'],
  ['found', '找到；建立', 'v.'],
  ['give', '给；给予', 'v.'],
  ['take', '拿；花费', 'v.'],
  ['make', '制作；使', 'v.'],
  ['makes', '制作；使得', 'v.'],
  ['create', '创造；创建', 'v.'],
  ['build', '建造；构建', 'v.'],
  ['open', '打开；开放的', 'v./adj.'],
  ['close', '关闭；接近', 'v./adj.'],
  ['start', '开始；启动', 'v.'],
  ['begin', '开始', 'v.'],
  ['end', '结束；末端', 'v./n.'],
  ['stop', '停止', 'v.'],
  ['change', '改变；变化', 'v./n.'],
  ['keep', '保持；保留', 'v.'],
  ['help', '帮助', 'v./n.'],
  ['share', '分享；共享', 'v.'],
  ['connect', '连接；联系', 'v.'],
  ['carry', '承载；携带', 'v.'],
  ['bring', '带来', 'v.'],
  ['come', '来；到来', 'v.'],
  ['go', '去；前往', 'v.'],
  ['walk', '走；散步', 'v.'],
  ['run', '跑；运行', 'v.'],
  ['live', '生活；居住；现场的', 'v./adj.'],
  ['sleep', '睡觉', 'v.'],
  ['wait', '等待', 'v.'],
  ['good', '好的；有益的', 'adj.'],
  ['great', '伟大的；极好的', 'adj.'],
  ['best', '最好的', 'adj.'],
  ['better', '更好的', 'adj.'],
  ['beautiful', '美丽的；优美的', 'adj.'],
  ['wonderful', '美妙的；极好的', 'adj.'],
  ['happy', '快乐的；幸福的', 'adj.'],
  ['new', '新的', 'adj.'],
  ['old', '旧的；年长的', 'adj.'],
  ['small', '小的', 'adj.'],
  ['large', '大的', 'adj.'],
  ['big', '大的', 'adj.'],
  ['long', '长的；长久的', 'adj.'],
  ['short', '短的；矮的', 'adj.'],
  ['high', '高的', 'adj.'],
  ['low', '低的', 'adj.'],
  ['warm', '温暖的；热情的', 'adj.'],
  ['cold', '冷的；寒冷的', 'adj.'],
  ['bright', '明亮的；聪明的', 'adj.'],
  ['dark', '黑暗的；深色的', 'adj.'],
  ['clear', '清晰的；清楚的', 'adj.'],
  ['simple', '简单的；朴素的', 'adj.'],
  ['deep', '深的；深刻的', 'adj.'],
  ['true', '真实的；真正的', 'adj.'],
  ['free', '自由的；免费的', 'adj.'],
  ['ready', '准备好的', 'adj.'],
  ['different', '不同的', 'adj.'],
  ['same', '相同的', 'adj.'],
  ['important', '重要的', 'adj.'],
  ['possible', '可能的', 'adj.'],
  ['easy', '容易的', 'adj.'],
  ['hard', '困难的；坚硬的', 'adj.'],
  ['slowly', '缓慢地', 'adv.'],
  ['softly', '轻柔地', 'adv.'],
  ['brightly', '明亮地', 'adv.'],
  ['truly', '真正地；确实', 'adv.'],
  ['always', '总是；一直', 'adv.'],
  ['never', '从不；永不', 'adv.'],
  ['often', '经常', 'adv.'],
  ['again', '再次；又一次', 'adv.'],
  ['together', '一起；共同', 'adv.'],
  ['still', '仍然；静止的', 'adv./adj.'],
  ['already', '已经', 'adv.'],
  ['almost', '几乎', 'adv.'],
  ['enough', '足够；充足的', 'adv./det.'],
  ['please', '请', 'int.'],
  ['sorry', '抱歉；对不起', 'int.'],
  ['goodbye', '再见', 'int.'],
  ['morning', '早晨', 'n.'],

  // 中文常见词（反向查询与离线中译英）
  ['你好', 'hello; hi'],
  ['您好', 'hello; good day'],
  ['世界', 'world'],
  ['语言', 'language'],
  ['文化', 'culture'],
  ['桥梁', 'bridge'],
  ['单词', 'word'],
  ['故事', 'story'],
  ['月亮', 'moon'],
  ['城市', 'city'],
  ['安静的', 'quiet'],
  ['宁静的', 'quiet; tranquil'],
  ['图书馆', 'library'],
  ['翻译', 'translate; translation'],
  ['译文', 'translation'],
  ['信达雅', 'faithfulness, expressiveness and elegance'],
  ['欢迎', 'welcome'],
  ['谢谢', 'thank you'],
  ['阅读', 'read; reading'],
  ['项目', 'project'],
  ['词典', 'dictionary'],
  ['文本', 'text'],
  ['自由', 'freedom'],
  ['和平', 'peace'],
  ['未来', 'future'],
  ['希望', 'hope'],
  ['梦想', 'dream'],
  ['生活', 'life'],
  ['时间', 'time'],
  ['朋友', 'friend'],
  ['美好', 'beautiful; wonderful'],
  ['照耀', 'shine'],
  ['月光', 'moonlight'],
]

export const dictionary: DictionaryEntry[] = rawEntries.map(([word, meaning, pos, phonetic]) => ({
  word,
  meaning,
  pos,
  phonetic,
}))

export function normalizeTerm(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:，。！？；：、"'“”‘’()（）\s]+$/g, '')
}

/** 英汉双向查词：优先精确匹配，其次词首匹配、释义包含匹配。 */
export function lookupDictionary(query: string, limit = 40): DictionaryEntry[] {
  const term = normalizeTerm(query)
  if (!term) return []
  const lower = term.toLowerCase()
  const exact = dictionary.filter(item => item.word.toLowerCase() === lower || normalizeTerm(item.word) === term)
  if (exact.length) return exact.slice(0, limit)
  const prefixed = dictionary.filter(item => item.word.toLowerCase().startsWith(lower))
  const contained = dictionary.filter(item => item.word.toLowerCase().includes(lower) || item.meaning.toLowerCase().includes(lower))
  return [...prefixed, ...contained.slice(0, limit)].slice(0, limit)
}

/** 离线整句常用表达表，用于无网络时的高质量兜底。 */
const phraseBook: Record<string, string> = {
  'hello, world!': '你好，世界！',
  'language is a bridge between cultures.': '语言是文化之间的桥梁。',
  'every word tells a story.': '每个词都讲述着一个故事。',
  'the moon shines over the quiet city.': '月光洒在宁静的城市上空。',
  'welcome to the library.': '欢迎来到图书馆。',
  'thank you for reading.': '感谢阅读。',
  'hello': '你好',
  'thank you': '谢谢',
  'good morning': '早上好',
  'good night': '晚安',
  'how are you': '你好吗',
  'i love you': '我爱你',
  'nice to meet you': '很高兴认识你',
  '你好，世界！': 'Hello, world!',
  '语言是文化之间的桥梁。': 'Language is a bridge between cultures.',
}

const enZhMap = new Map<string, string>()
const zhEnMap = new Map<string, string>()
for (const entry of dictionary) {
  if (/^[\x20-\x7e]+$/.test(entry.word)) {
    if (!enZhMap.has(entry.word)) enZhMap.set(entry.word, entry.meaning.split('；')[0].split(';')[0].trim())
  } else if (!zhEnMap.has(entry.word)) {
    zhEnMap.set(entry.word, entry.meaning.split('；')[0].split(';')[0].trim())
  }
}

function firstMeaning(word: string): string | undefined {
  const w = word.toLowerCase()
  const direct = enZhMap.get(w)
  if (direct) return direct
  if (w.endsWith('ies') && w.length > 4) return enZhMap.get(w.slice(0, -3) + 'y')
  if (w.endsWith('es') && w.length > 3) return enZhMap.get(w.slice(0, -2)) ?? enZhMap.get(w.slice(0, -1))
  if (w.endsWith('s') && w.length > 3) return enZhMap.get(w.slice(0, -1))
  if (w.endsWith('ed') && w.length > 4) return enZhMap.get(w.slice(0, -2)) ?? enZhMap.get(w.slice(0, -1))
  if (w.endsWith('ing') && w.length > 5) return enZhMap.get(w.slice(0, -3)) ?? enZhMap.get(w.slice(0, -3) + 'e')
  if (w.endsWith('ly') && w.length > 4) return enZhMap.get(w.slice(0, -2))
  return undefined
}

function isChinese(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text)
}

/**
 * 离线逐词/逐段翻译：优先常见表达，再做词典替换。
 * 无网络时保证软件仍可运行，并保留未收录的专有名词。
 */
export function offlineTranslate(segment: string, target: LangCode = 'zh-CN'): string {
  const trimmed = segment.trim()
  if (!trimmed) return segment
  const key = trimmed.toLowerCase().replace(/\s+/g, ' ')

  if (target === 'zh-CN' || target === 'ja' || target === 'ko') {
    const phrase = phraseBook[key] ?? phraseBook[key.replace(/[.,!?;:，。！？；：]+$/, '')]
    if (phrase && (target === 'zh-CN' || isChinese(phrase))) return phrase
  } else {
    const phrase = zhEnMap.get(trimmed)
    if (phrase) return phrase
    const reverse = Object.entries(phraseBook).find(([k]) => isChinese(k) && k.replace(/[。！？，]/g, '') === trimmed.replace(/[。！？，]/g, ''))
    if (reverse) return reverse[1]
  }

  // 英文 → 中文：逐词映射，中文之间不额外加空格
  if (!isChinese(trimmed)) {
    const tokens = trimmed.split(/([A-Za-z]+(?:['’][A-Za-z]+)?|\s+|[^\sA-Za-z]+)/g).filter(Boolean)
    let out = ''
    let prevZh = false
    for (const token of tokens) {
      if (/^\s+$/.test(token)) {
        if (!prevZh) out += token
        continue
      }
      if (/^[A-Za-z]/.test(token)) {
        const meaning = firstMeaning(token) ?? token
        const zh = /[\u4e00-\u9fff]/.test(meaning)
        // 中文词之间不需要保留英文空格；未译出的英文词之间保留空格
        if (prevZh && !zh && out && !/\s$/.test(out)) out += ' '
        out += meaning
        prevZh = zh
      } else {
        out += token
        prevZh = false
      }
    }
    return out.replace(/ +([，。！？；：])/g, '$1')
  }

  // 中文 → 英文：最大正向匹配
  const sortedZh = [...zhEnMap.keys()].sort((a, b) => b.length - a.length)
  let out = ''
  let rest = trimmed
  while (rest) {
    const hit = sortedZh.find(word => rest.startsWith(word))
    if (hit) {
      out += (out && !out.endsWith(' ') ? ' ' : '') + zhEnMap.get(hit)
      rest = rest.slice(hit.length)
    } else {
      out += rest[0]
      rest = rest.slice(1)
    }
  }
  return out
}
