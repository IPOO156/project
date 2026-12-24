import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { login } from './helpers/login'
import { mockApi } from './helpers/mockApi'

// 视觉验收以 Edge 为准
test.use({ channel: 'msedge' })

/** 年度总结在消息中心弹窗内滚动，分段滚动截取真实可见区域 */
async function captureReport(page: Page, prefix: string): Promise<void> {
  await page.evaluate(() => {
    const scroller = document.querySelector('.ar-dialog__scroll')
    if (scroller) scroller.scrollTop = 0
  })
  // 等封面入场动画与数字滚动计数结束，确保截图是最终态
  await page.waitForTimeout(1300)
  await page.screenshot({ path: `test-results/annual-report/${prefix}-1-cover.png` })

  const targets = [
    ['2-prologue', '.prologue'],
    ['3-numbers', '.overview'],
    ['3b-persona', '.persona'],
    ['4-highlights', '.highlights'],
    ['5-seasons', '.seasons'],
    ['6-chapters', '#report-chapters'],
    ['7-certificates', '.certs'],
    ['8-footprints', '.footprints'],
    ['9-learning', '.learning'],
    ['10-keywords', '.keywords'],
    ['11-closing', '.closing'],
    ['12-full', '.full'],
  ] as const
  for (const [name, selector] of targets) {
    const target = page.locator(selector).first()
    if ((await target.count()) === 0) continue
    if (selector === '#report-chapters') {
      // 篇章舞台很高，直接对齐到章节顶部，截取第一幕（而不是滚动到中途）
      await page.evaluate(() => {
        const scroller = document.querySelector('.ar-dialog__scroll') as HTMLElement | null
        const el = document.querySelector('#report-chapters') as HTMLElement | null
        if (!scroller || !el) return
        const top =
          el.getBoundingClientRect().top -
          scroller.getBoundingClientRect().top +
          scroller.scrollTop -
          12
        scroller.scrollTop = top
      })
    } else {
      await target.scrollIntoViewIfNeeded()
    }
    // 等滚动渐入、计数动画与印章描边结束，避免截到中间态
    await page.waitForTimeout(1400)
    await page.screenshot({ path: `test-results/annual-report/${prefix}-${name}.png` })
  }
}

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => {
    const scroller = document.querySelector('.ar-dialog__scroll') as HTMLElement | null
    const content = document.querySelector('.ar-dialog__body') as HTMLElement | null
    const scrollerOverflow = scroller ? scroller.scrollWidth - scroller.clientWidth : 0
    const contentOverflow = content ? content.scrollWidth - content.clientWidth : 0
    return Math.max(scrollerOverflow, contentOverflow)
  })
}

async function openFullReport(page: Page): Promise<void> {
  const toggle = page.locator('.full__toggle')
  await toggle.scrollIntoViewIfNeeded()
  await toggle.click()
  await expect(page.locator('.md-report__table')).toBeVisible()
}

async function openDialogFromMessageCenter(page: Page): Promise<void> {
  await page.goto('/messages')
  await expect(page.locator('.annual-entry')).toBeVisible()
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'test-results/annual-report/entry-message-center.png' })
  await page.getByRole('button', { name: '开启年度回顾' }).click()
  await expect(page.locator('.ar-dialog')).toBeVisible()
}

/**
 * 年度总结（文档第十三章）前端闭环用例。
 * 入口：消息中心年度特刊卡片 → 弹窗沉浸式报告（无侧边栏入口）；
 * 覆盖：空态 → 生成 → 报告渲染 → 年度影片 → 完整报告折叠展开 → 桌面/移动端截图；
 * 以及第十三章接口 404 时自动降级为本地汇总。
 */
// 视觉验收以本机 Edge 为准（channel 必须放在顶层，不能写在 describe 内）
test.use({ channel: 'msedge' })

test.describe('年度总结（mock）', () => {
  // 含桌面 + 移动端多段截图与海报生成，单用例耗时较长
  test.describe.configure({ timeout: 120000 })
  test.use({ actionTimeout: 20000 })

  test('登录后弹出年度总结邀请，点击后才进入年度总结并生成报告', async ({ page }) => {
    await mockApi(page)
    await login(
      page,
      'student',
      { userNo: '202401002', password: 'mock-password' },
      { annualAuto: true },
    )

    // 登录后进入首页只弹邀请卡片，不会直接进入年度总结
    await expect(page.locator('.invite')).toBeVisible({ timeout: 15000 })
    await expect(page.locator('.ar-dialog')).toHaveCount(0)
    await page.waitForTimeout(600)
    await page.screenshot({ path: 'test-results/annual-report/login-invite.png' })
    // 移动端邀请弹窗不横向溢出
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(300)
    const inviteOverflow = await page.evaluate(() => {
      const card = document.querySelector('.invite') as HTMLElement | null
      return card ? card.scrollWidth - card.clientWidth : 0
    })
    expect(inviteOverflow).toBeLessThanOrEqual(1)
    await page.screenshot({ path: 'test-results/annual-report/login-invite-mobile.png' })
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.waitForTimeout(200)
    await page.getByRole('button', { name: '拆开我的年度总结' }).click()

    // 点击邀请后才跳转到消息中心并打开年度总结
    await expect(page).toHaveURL(/\/messages/)
    await expect(page.locator('.ar-dialog')).toBeVisible({ timeout: 15000 })
    await expect(page.getByText('还没有生成年度成长报告')).toBeVisible()
    await page.getByRole('button', { name: '关闭年度总结' }).click()
    await expect(page.locator('.ar-dialog')).toBeHidden()

    await openDialogFromMessageCenter(page)

    await expect(page.getByText('还没有生成年度成长报告')).toBeVisible()
    await page.getByRole('button', { name: /生成 \d{4} 年度报告/ }).click()

    await expect(page.locator('.report-cover__title')).toHaveText('2026 年度成长总结报告', {
      timeout: 15000,
    })
    await expect(page.getByText('2026：逐梦前行')).toBeVisible()
    await expect(page.locator('.overview__title')).toBeVisible()

    await openFullReport(page)
    await expect(page.locator('.md-report__table')).toBeVisible()
  })

  test('已有报告自动加载并完整渲染，支持年度影片，输出桌面与移动端截图', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await mockApi(page, { annualReportGenerated: true })
    const deletedAiConversations: string[] = []
    page.on('request', (req) => {
      if (req.method() === 'DELETE' && req.url().includes('/ai/conversations/')) {
        deletedAiConversations.push(req.url())
      }
    })
    await login(
      page,
      'student',
      { userNo: '202401002', password: 'mock-password' },
      { annualAuto: true },
    )

    // 登录邀请 → 点击 → 进入消息中心年度总结并自动播放年度影片
    await expect(page.locator('.invite')).toBeVisible({ timeout: 15000 })
    await page.getByRole('button', { name: '拆开我的年度总结' }).click()
    await expect(page).toHaveURL(/\/messages/)
    const autoFilm = page.locator('.film')
    await expect(autoFilm).toBeVisible({ timeout: 15000 })
    await expect(autoFilm.locator('.film-scene__title--cover')).toContainText('2026：逐梦前行')
    await expect(autoFilm.locator('.film-scene__persona')).toContainText('追光实干家')
    await page.screenshot({ path: 'test-results/annual-report/login-auto-film.png' })
    await page.getByRole('button', { name: '关闭年度影片' }).click()
    await expect(autoFilm).toBeHidden()

    await expect(page.locator('.ar-dialog')).toBeVisible()
    await expect(page.locator('.report-cover__title')).toHaveText('2026 年度成长总结报告', {
      timeout: 15000,
    })
    await expect(page.getByText('2026：逐梦前行')).toBeVisible()
    await expect(page.locator('.overview__title')).toBeVisible()
    // AI 年度画像：来自 AI 接口（mock 返回 JSON），封面同步展示年度称号
    await expect(
      page.locator('#report-persona').getByRole('heading', { name: 'AI 年度画像' }),
    ).toBeVisible()
    await expect(page.locator('.persona__name')).toHaveText('追光实干家')
    await expect(page.locator('.persona__source')).toContainText('由 AI 根据你的真实数据生成', {
      timeout: 6000,
    })
    await expect(page.locator('.report-cover__persona')).toContainText('追光实干家')
    // AI 临时会话用完即删，不留在「档案智能助手」对话历史里
    await expect.poll(() => deletedAiConversations.length, { timeout: 6000 }).toBeGreaterThan(0)
    await expect(page.getByRole('heading', { name: '四季篇章' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '高光时刻' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '成长篇章' })).toBeVisible()
    await expect(
      page.locator('#report-certificates').getByRole('heading', { name: '证书与荣誉' }),
    ).toBeVisible()
    await expect(
      page.locator('#report-footprints').getByRole('heading', { name: '年度足迹' }),
    ).toBeVisible()
    await expect(page.getByRole('heading', { name: '学业收获' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '年度关键词' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '写在最后' })).toBeVisible()
    // 一句话寄语：优先 AI 根据真实数据生成
    await expect(page.locator('.closing__blessing-text')).toContainText('2027 年的你', {
      timeout: 6000,
    })

    // 年度影片：自动播放、可切换、Esc 关闭
    await page.locator('.ar-dialog__bar').getByRole('button', { name: '播放年度影片' }).click()
    const film = page.locator('.film')
    await expect(film).toBeVisible()
    await expect(film.locator('.film-scene__title--cover')).toContainText('2026：逐梦前行')
    await film.getByRole('button', { name: '下一幕' }).click()
    await expect(film.locator('.film-metric')).toHaveCount(4)
    await page.waitForTimeout(900)
    await page.screenshot({ path: 'test-results/annual-report/desktop-10-film.png' })
    // 第 4 幕：文案不再写死「五个维度」，按实际篇章数动态生成
    await film.getByRole('button', { name: '下一幕' }).click()
    await film.getByRole('button', { name: '下一幕' }).click()
    await expect(film.locator('.film-scene__title')).toContainText('不只在一种身份里发光')
    await page.waitForTimeout(900)
    await page.screenshot({ path: 'test-results/annual-report/desktop-10b-film-chapters.png' })
    await page.keyboard.press('Escape')
    await expect(film).toBeHidden()

    // 年度节奏：点击 8 月柱状图查看当月做过的事
    await page.locator('.overview').scrollIntoViewIfNeeded()
    await page.waitForTimeout(400)
    await page.getByRole('button', { name: /^8月/ }).click()
    await expect(page.locator('.rhythm__detail')).toContainText('年度成长节点 5')

    // 年度海报：打开预览并截图
    await page.locator('.ar-dialog__bar').getByRole('button', { name: '生成年度海报' }).click()
    await expect(page.locator('.poster-mask')).toBeVisible()
    await expect(page.locator('.poster-dialog__img')).toBeVisible({ timeout: 8000 })
    await expect(page.locator('.poster-dialog__img')).toHaveAttribute('src', /^data:image\/png/)
    await page.waitForTimeout(350)
    await page.screenshot({ path: 'test-results/annual-report/desktop-10-poster.png' })
    await page.getByRole('button', { name: '关闭海报预览' }).click()
    await expect(page.locator('.poster-mask')).toBeHidden()

    await openFullReport(page)
    await expect(page.getByRole('heading', { name: '学习数据' })).toBeVisible()
    await expect(page.locator('.full').getByRole('heading', { name: '年度足迹' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '数据说明' })).toBeVisible()

    // 折叠明细可展开（完整报告内的学习数据）
    await page
      .locator('.full')
      .getByRole('button', { name: /展开全部 8 门课程/ })
      .click()
    await expect(page.locator('.full .course-table tbody tr')).toHaveCount(8)

    await captureReport(page, 'desktop')

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/messages?annual=1')
    await expect(page.locator('.ar-dialog')).toBeVisible()
    await expect(page.locator('.report-cover__title')).toHaveText('2026 年度成长总结报告', {
      timeout: 15000,
    })
    await expect(page.locator('.overview__title')).toBeVisible()
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1)

    await captureReport(page, 'mobile')
  })

  test('年度报告接口不可用时展示错误提示，不做本地降级', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await mockApi(page, { annualReportUnavailable: true })
    await login(page, 'student', { userNo: '202401002', password: 'mock-password' })
    await page.goto('/messages?annual=1')

    await expect(page.locator('.ar-dialog')).toBeVisible()
    await expect(page.locator('.ar-alert')).toContainText('年度报告加载失败，请稍后重试', {
      timeout: 15000,
    })
    await expect(page.locator('.ar-local-banner')).toHaveCount(0)
    await expect(page.getByText('本地汇总模式')).toHaveCount(0)
    await expect(page.locator('.report-cover')).toHaveCount(0)
    await page.screenshot({ path: 'test-results/annual-report/backend-unavailable.png' })

    // 点击重新加载仍失败：继续展示错误，不生成假报告
    await page.getByRole('button', { name: '重新加载' }).click()
    await expect(page.locator('.ar-alert')).toContainText('年度报告加载失败，请稍后重试')
    await expect(page.locator('.report-cover')).toHaveCount(0)
  })
})
