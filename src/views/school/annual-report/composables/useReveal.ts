import type { Ref } from 'vue'
import { onBeforeUnmount, onMounted, ref } from 'vue'

/**
 * 滚动渐入：优先以所在弹窗滚动容器为观察根（年度总结在消息中心弹窗内），
 * 非弹窗场景回退到页面滚动容器 .layout__content，进入视口后一次性置为可见。
 */
export function useReveal(elementRef: Ref<HTMLElement | null>) {
  const isVisible = ref(false)
  let observer: IntersectionObserver | null = null

  onMounted(() => {
    const el = elementRef.value
    if (!el) return
    if (!('IntersectionObserver' in window)) {
      isVisible.value = true
      return
    }
    const root =
      (el.closest('[data-report-scroll]') as HTMLElement | null) ??
      (document.querySelector('.layout__content') as HTMLElement | null)
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              isVisible.value = true
            })
          })
          observer?.disconnect()
          observer = null
        })
      },
      { threshold: 0.08, rootMargin: '0px 0px -36px 0px', root },
    )
    // 等布局稳定后再监听，避免首屏元素初始态尚未绘制就触发
    window.setTimeout(() => {
      if (observer) observer.observe(el)
    }, 60)
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
    observer = null
  })

  return { isVisible }
}
