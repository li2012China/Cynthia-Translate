/**
 * 液态玻璃光照系统。
 * 用一次全局指针监听驱动所有 .liquid-surface 的高光位置与强度，
 * CSS 侧通过 @property 插值让高光「流动」，并记录点击原点供页面扩散动画使用。
 * 不依赖 requestAnimationFrame：窗口在后台时 rAF 会被节流，高光将卡住。
 */
let installed = false

export function installLiquidGlass() {
  if (installed) return
  installed = true

  const root = document.documentElement
  let active: HTMLElement | null = null

  const fadeOut = () => {
    active?.style.setProperty('--li', '0')
    active = null
  }

  document.addEventListener('pointermove', event => {
    const el = (event.target as Element | null)?.closest?.('.liquid-surface') as HTMLElement | null
    if (el !== active) {
      active?.style.setProperty('--li', '0')
      active = el
    }
    if (!el) return
    const rect = el.getBoundingClientRect()
    el.style.setProperty('--lx', `${event.clientX - rect.left}px`)
    el.style.setProperty('--ly', `${event.clientY - rect.top}px`)
    el.style.setProperty('--li', '1')
  }, { passive: true })

  document.addEventListener('pointerdown', event => {
    root.style.setProperty('--liquid-ox', `${event.clientX}px`)
    root.style.setProperty('--liquid-oy', `${event.clientY}px`)
  }, { passive: true, capture: true })

  window.addEventListener('blur', fadeOut)
  document.addEventListener('pointerout', event => {
    if (!event.relatedTarget) fadeOut()
  }, { passive: true })
}
