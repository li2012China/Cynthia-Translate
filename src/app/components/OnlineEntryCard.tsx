import { useEffect, useState } from 'react'
import { ChevronDown, Plus, Volume2 } from 'lucide-react'
import { primaryMeaning, resolveUapiAudio, splitMeaning, type UapiEntry } from '../../lib/uapiDictionary'
import type { GlossaryEntry } from '../../lib/types'
import { fieldStyle, pillButton } from '../styles'

interface OnlineEntryCardProps {
  entry: UapiEntry
  glossary: GlossaryEntry[]
  onAddGlossary: (source: string, target: string) => void
}

export default function OnlineEntryCard({ entry, glossary, onAddGlossary }: OnlineEntryCardProps) {
  const [target, setTarget] = useState(primaryMeaning(entry))
  const [audioError, setAudioError] = useState('')
  const [playing, setPlaying] = useState<string | null>(null)

  useEffect(() => {
    setTarget(primaryMeaning(entry))
    setAudioError('')
    setPlaying(null)
  }, [entry])

  const inTerms = glossary.some(item => item.source.toLowerCase() === entry.word.toLowerCase())
  const definitions = entry.definitions ?? []
  const english = entry.english_definitions ?? []
  const forms = entry.word_forms ?? []
  const phrases = entry.phrases ?? []
  const synonyms = entry.synonyms ?? []
  const examples = entry.examples ?? []

  async function play(audio: string | undefined, accent: string) {
    const url = await resolveUapiAudio(audio)
    if (!url) { setAudioError('发音暂时不可用，请重试'); return }
    setAudioError('')
    const element = new Audio(url)
    setPlaying(accent)
    element.onended = () => setPlaying(null)
    element.onerror = () => { setPlaying(null); setAudioError('发音加载失败，重新查词即可刷新') }
    void element.play().catch(() => { setPlaying(null); setAudioError('音频播放被阻止') })
  }

  return (
    <article className="space-y-3.5 text-[#182440] select-text">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 lang="en" className="text-2xl font-extrabold tracking-tight break-words">{entry.word}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            {(['uk', 'us'] as const).map(accent => {
              const item = entry.phonetics?.[accent]
              if (!item?.text) return null
              return (
                <span key={accent} className="inline-flex items-center gap-1 text-xs font-medium text-[#5d6a83]">
                  <span className="font-bold uppercase text-[#6c7896]">{accent}</span> /{item.text}/
                  {item.audio && (
                    <button
                      type="button"
                      aria-label={`播放${accent === 'uk' ? '英式' : '美式'}发音`}
                      title={`播放${accent === 'uk' ? '英式' : '美式'}发音`}
                      onClick={() => play(item.audio, accent)}
                      className={`grid size-6 place-items-center rounded-full hover:bg-indigo-100 ${playing === accent ? 'text-indigo-700' : 'text-[#5b6791]'}`}
                    ><Volume2 aria-hidden="true" size={13} /></button>
                  )}
                </span>
              )
            })}
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-indigo-200/70 bg-indigo-50/90 px-2 py-0.5 text-[10px] font-bold text-indigo-800">UAPI 词典</span>
      </div>

      {audioError && <p className="text-[11px] text-amber-800">{audioError}</p>}

      {entry.exam_tags && entry.exam_tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {entry.exam_tags.map(tag => <span key={tag} className="rounded-md bg-white/75 px-1.5 py-0.5 text-[10px] font-semibold text-[#546186]">{tag}</span>)}
        </div>
      )}

      {definitions.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-[11px] font-bold tracking-wider text-[#6b7799]">中文释义</h4>
          <ul className="space-y-2">
            {definitions.map((item, index) => {
              const parsed = splitMeaning(item.meaning || '')
              const pos = item.part_of_speech || parsed.pos
              return (
                <li key={index} className="flex items-start gap-2 text-sm leading-relaxed">
                  {pos ? <span className="mt-0.5 shrink-0 rounded-md bg-indigo-100/90 px-1.5 py-0.5 text-[10px] font-bold text-indigo-900">{pos}</span> : <span className="mt-2 size-1.5 shrink-0 rounded-full bg-indigo-400" />}
                  <span>{parsed.text || item.meaning}</span>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {!inTerms && (
        <div className="rounded-xl border border-white bg-white/70 p-2.5">
          <label className="block text-[11px] font-bold text-[#5d6a83]">固定译法 · 加入术语表</label>
          <div className="mt-1.5 flex items-center gap-1.5">
            <input
              aria-label={`${entry.word} 的固定译法`}
              value={target}
              onChange={event => setTarget(event.target.value)}
              className={`${fieldStyle} min-h-8 min-w-0 flex-1 rounded-xl px-2 text-xs`}
            />
            <button
              type="button"
              disabled={!target.trim()}
              onClick={() => onAddGlossary(entry.word, target.trim())}
              className={pillButton + ' min-h-8 px-2.5'}
            ><Plus aria-hidden="true" size={13} />术语</button>
          </div>
        </div>
      )}
      {inTerms && <p className="rounded-xl bg-amber-50/90 px-2.5 py-1.5 text-xs font-semibold text-amber-900">已在术语表中，原文中出现时会高亮提示固定译法。</p>}

      {(forms.length || phrases.length || english.length || synonyms.length || examples.length) > 0 && (
        <div className="space-y-2 border-t border-[#8497ba]/30 pt-3">
          {forms.length > 0 && (
            <details open>
              <summary className="flex cursor-pointer items-center gap-1 text-[11px] font-bold tracking-wider text-[#6b7799]"><ChevronDown size={12} />词形变化</summary>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {forms.map((item, index) => <span key={index} className="rounded-lg bg-white/75 px-2 py-1 text-xs"><span className="text-[#6b7799]">{item.name}：</span><b>{item.value}</b></span>)}
              </div>
            </details>
          )}
          {phrases.length > 0 && (
            <details open={definitions.length === 0}>
              <summary className="flex cursor-pointer items-center gap-1 text-[11px] font-bold tracking-wider text-[#6b7799]"><ChevronDown size={12} />常见词组</summary>
              <ul className="mt-1.5 space-y-1">
                {phrases.slice(0, 12).map((item, index) => (
                  <li key={index} className="flex flex-wrap items-baseline gap-x-2 text-xs"><b lang="en">{item.phrase}</b><span className="text-[#4d5c78]">{item.meaning}</span></li>
                ))}
              </ul>
            </details>
          )}
          {english.length > 0 && (
            <details>
              <summary className="flex cursor-pointer items-center gap-1 text-[11px] font-bold tracking-wider text-[#6b7799]"><ChevronDown size={12} />英英释义</summary>
              <ul className="mt-1.5 space-y-2">
                {english.slice(0, 6).map((item, index) => (
                  <li key={index} className="text-xs leading-relaxed">
                    {item.part_of_speech && <span className="mr-1 font-bold text-indigo-900">{item.part_of_speech}</span>}
                    <span>{item.definition}</span>
                    {item.examples && item.examples.length > 0 && (
                      <ul className="mt-1 space-y-0.5 pl-2 text-[#5d6a83] italic">
                        {item.examples.slice(0, 2).map((ex, i) => <li key={i} lang="en">“{ex}”</li>)}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {synonyms.length > 0 && (
            <details>
              <summary className="flex cursor-pointer items-center gap-1 text-[11px] font-bold tracking-wider text-[#6b7799]"><ChevronDown size={12} />近义词</summary>
              <ul className="mt-1.5 space-y-1">
                {synonyms.slice(0, 6).map((item, index) => (
                  <li key={index} className="text-xs leading-relaxed">
                    {[item.part_of_speech, item.meaning].filter(Boolean).join(' ') && <span className="font-semibold text-[#4d5c78]">{[item.part_of_speech, item.meaning].filter(Boolean).join(' ')}：</span>}
                    <span lang="en">{item.words.slice(0, 10).join(', ')}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {examples.length > 0 && (
            <details>
              <summary className="flex cursor-pointer items-center gap-1 text-[11px] font-bold tracking-wider text-[#6b7799]"><ChevronDown size={12} />双语例句</summary>
              <ul className="mt-1.5 space-y-2">
                {examples.slice(0, 6).map((item, index) => (
                  <li key={index} className="rounded-xl bg-white/60 px-2.5 py-1.5 text-xs leading-relaxed">
                    <p lang="en" className="font-medium">{item.source}</p>
                    <p className="mt-0.5 text-[#4d5c78]">{item.translation}</p>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </article>
  )
}
