import { Languages } from 'lucide-react'

/** 保留 Figma 设计稿中的星球与玻璃徽章主视觉。 */
export default function StudioMark() {
  return (
    <div aria-hidden="true" className="relative isolate grid h-36 w-56 max-w-full place-items-center sm:h-44 sm:w-72">
      <svg viewBox="0 0 300 192" fill="none" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <radialGradient id="orb" cx=".29" cy=".18" r=".96">
            <stop stopColor="#fff" />
            <stop offset=".32" stopColor="#e6f2ff" />
            <stop offset=".72" stopColor="#becafa" />
            <stop offset="1" stopColor="#a79bea" />
          </radialGradient>
          <linearGradient id="rim" x1="71" y1="42" x2="226" y2="143" gradientUnits="userSpaceOnUse">
            <stop stopColor="#fff" />
            <stop offset=".48" stopColor="#d4ddff" />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
        </defs>
        <circle cx="152" cy="96" r="72" fill="url(#orb)" stroke="white" strokeWidth="1.8" className="drop-shadow-[0_14px_20px_#635fc342]" />
        <ellipse cx="151" cy="96" rx="118" ry="31" transform="rotate(-18 151 96)" stroke="url(#rim)" strokeWidth="2" />
        <ellipse cx="151" cy="96" rx="110" ry="27" transform="rotate(18 151 96)" stroke="white" strokeOpacity=".65" />
        <circle cx="49" cy="131" r="5" fill="#b6c7ff" stroke="white" />
        <circle cx="265" cy="68" r="4" fill="#d1bcfa" stroke="white" />
        <path d="M233 31v16m-8-8h16M68 51v12m-6-6h12" stroke="#737bb9" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span className="relative grid size-[74px] -rotate-6 place-items-center rounded-[24px] border border-white bg-white/68 text-[#444eae] shadow-[inset_0_1px_2px_white,0_9px_26px_#525b9940] backdrop-blur-md sm:size-[86px]">
        <Languages size={38} strokeWidth={1.65} />
      </span>
    </div>
  )
}
