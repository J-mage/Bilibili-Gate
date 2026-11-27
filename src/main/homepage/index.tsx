import { FloatButton } from 'antd'
import { delay } from 'es-toolkit'
import { APP_CLS_ROOT, appWarn, createReactRoot } from '$common'
import { AppRoot, SetupForPage } from '$components/AppRoot'
import { GateFloatEntry } from '$components/GateFloatEntry'
import { registerSettingsGmCommand } from '$components/RecHeader/modals'
import { PureRecommend } from '$components/Recommends/PureRecommend'
import { SectionRecommend } from '$components/Recommends/SectionRecommend'
import { settings } from '$modules/settings'
import { getOnlyTab, inGateEntry } from '$routes'
import { isSafari } from '$ua'
import { poll, tryAction, tryToRemove } from '$utility/dom'
import { initDefaultHomepageLargePreview } from '../default-homepage'
import { initMyRelations } from './init-relations'
import type { Root } from 'react-dom/client'

const bewlyEnabledSelector = 'html.bewly-design:not(:has(#i_cecream,#app))'
function hasBewlyBewly() {
  return !!document.querySelector(bewlyEnabledSelector)
}

// 有时入口检测不到 bewly, bewly 比本脚本后运行, 在渲染完成后, 持续检测一段时间, 检测到取消渲染
function tryDetectBewlyBewly() {
  return tryAction(
    bewlyEnabledSelector,
    () => {
      appWarn(`unmount for using bewly-design`)
      root?.unmount()
    },
    {
      pollTimeout: 5_000,
      warnOnTimeout: false,
    },
  )
}

let root: Root | undefined

export async function initHomepage() {
  tryToRemove('.adblock-tips') // 提示有插件影响
  tryToRemove('.vip-login-tip') // 登录-大会员券
  tryAction('html.gray', (el) => el.classList.remove('gray')) // 变灰
  registerSettingsGmCommand()
  if (hasBewlyBewly()) {
    return appWarn(`quit for using bewly-design`)
  }

  // wait fetch login info
  // await initLoginStorePromise

  // fetch relations
  initMyRelations()

  const shouldInit = settings.pureRecommend || inGateEntry() || getOnlyTab()
  if (shouldInit) {
    await initHomepagePureRecommend()
    tryDetectBewlyBewly()
  } else if (settings.homepageInlineSection) {
    await initHomepageInlineSection()
    tryDetectBewlyBewly()
  } else {
    initHomepageGateFloatEntry()
    if (settings.videoCard.videoPreview.addTo.defaultHomepage) {
      initDefaultHomepageLargePreview()
    }
  }
}

/**
 * 老样式: 在默认首页自带推荐之上插入一个推荐块
 * - 不删除/不覆盖默认首页内容
 * - `pureRecommend` 为 false, 故 RecHeader 不吸顶, 全局样式也不隐藏默认内容
 *
 * 当前首页结构 (2026-11):
 * ```
 * <main class="bili-feed4-layout">
 *   <div class="fixed-channel-shim"></div>
 *   <div class="feed2">
 *     <div class="recommended-container_floor-aside"> ... 自带推荐 ...
 * ```
 * 插到 `.feed2` 之前, 保留 `.fixed-channel-shim` 的位置
 */
async function initHomepageInlineSection() {
  const layoutEl = await poll(() => document.querySelector('.bili-feed4-layout'))
  if (!layoutEl) {
    appWarn(`init fail, can not find .bili-feed4-layout`)
    return
  }

  writeInlineSection()
  const container = inlineSectionContainer
  if (!container) return

  root = createReactRoot(container)
  root.render(
    <AppRoot>
      <SetupForPage antd baseGlobalStyle />
      <SectionRecommend />
    </AppRoot>,
  )

  // B 站首页首屏渲染/水合可能清掉我们插入的节点, 或稍后才渲染 .feed2, 短时间内兜底
  keepInlineSectionInPlace()

  // 默认首页自带的卡片也在, 一并支持大图预览
  if (settings.videoCard.videoPreview.addTo.defaultHomepage) {
    initDefaultHomepageLargePreview()
  }
}

let inlineSectionContainer: HTMLElement | undefined

/**
 * 幂等: 保证推荐块在 `.feed2` 之前; 找不到位置时不做任何事
 */
function writeInlineSection() {
  const layoutEl = document.querySelector('.bili-feed4-layout')
  if (!layoutEl) return

  inlineSectionContainer ||= (() => {
    const el = document.createElement('section')
    el.classList.add(APP_CLS_ROOT)
    return el
  })()
  const container = inlineSectionContainer

  const feedEl = layoutEl.querySelector(':scope > .feed2')
  const inRightPlace = container.parentElement === layoutEl && (feedEl ? container.nextElementSibling === feedEl : true)
  if (inRightPlace) return

  if (feedEl) layoutEl.insertBefore(container, feedEl)
  else layoutEl.prepend(container)
}

function keepInlineSectionInPlace(duration = 10_000) {
  const timer = setInterval(writeInlineSection, 500)
  setTimeout(() => clearInterval(timer), duration)
}

function initHomepageGateFloatEntry() {
  const container = document.createElement('section')
  container.classList.add(APP_CLS_ROOT)
  document.body.append(container)

  root = createReactRoot(container)
  root.render(
    <AppRoot>
      <SetupForPage antd baseGlobalStyle />
      <GateFloatEntry />
    </AppRoot>,
  )
}

async function initHomepagePureRecommend() {
  // let bilibili default content run
  if (isSafari) await delay(500)

  tryToRemove('#i_cecream .bili-feed4-layout, body > #app .bili-feed4-layout') // main content
  tryToRemove('.bili-feed4 .header-channel')
  tryToRemove('.palette-button-wrap') // 右侧浮动按钮

  const biliLayout = document.createElement('div')
  biliLayout.classList.add('bili-feed4-layout', 'pure-recommend', APP_CLS_ROOT)
  // biliLayout should come after header+channel
  await poll(() => document.querySelector('.bili-feed4 .bili-header'), { interval: 20, timeout: 2_000 })
  document.body.append(biliLayout)

  const container = document.createElement('div')
  biliLayout.append(container)
  root = createReactRoot(container)
  root.render(
    <AppRoot>
      <SetupForPage antd baseGlobalStyle homePageGlobalStyle />
      <PureRecommend />
      <FloatButton.BackTop
        style={{
          // right
          insetInlineEnd: 'var(--back-top-right, 24px)',
        }}
      />
    </AppRoot>,
  )
}
