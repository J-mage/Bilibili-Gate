import { useCreation } from 'ahooks'
import { Button } from 'antd'
import clsx from 'clsx'
import { range } from 'es-toolkit'
import { memo, useMemo } from 'react'
import { baseDebug } from '$common'
import { RecGridSelf } from '$components/RecGrid'
import { useRefresh } from '$components/RecGrid/useRefresh'
import * as gridClassNames from '$components/RecGrid/video-grid.module.scss'
import { RecHeader } from '$components/RecHeader'
import { usePlainShortcutEnabled } from '$components/RecHeader/index.shared'
import { useDeferredTab } from '$components/RecHeader/tab'
import { VideoCard } from '$components/VideoCard'
import { useCardBorderCss } from '$components/VideoCard/card-border-css'
import { EApiType, type ETab } from '$enums'
import { refreshForHome } from '$modules/rec-services'
import { RecSelfContext, useInitRecSelf, useOnRefresh, useRecSelfContext } from '../rec.shared'

const debug = baseDebug.extend('components:SectionRecommend')

/**
 * 内嵌在默认首页顶部的推荐块 (老样式)
 * - 插入位置见 `initHomepageInlineSection()`: `.bili-feed4-layout > .feed2` 之前
 * - 固定 2 行, 没有无限滚动; 换一批靠 RecHeader 的刷新 / 切 Tab
 * - 加载条数由 `refreshForHome` 决定 (列数 * 2 行)
 */
export function SectionRecommend() {
  const recSelf = useInitRecSelf()
  const { tab } = useDeferredTab()
  const shortcutEnabled = usePlainShortcutEnabled()

  return (
    <RecSelfContext.Provider value={recSelf}>
      <section data-area='推荐' className='mb-30px'>
        <RecHeader tab={tab} shortcutEnabled={shortcutEnabled} />
        <TabContent key={tab} tab={tab} />
      </section>
    </RecSelfContext.Provider>
  )
}

const TabContent = memo(function TabContent({ tab }: { tab: ETab }) {
  const recSelf = useRecSelfContext()
  const self = useCreation(() => new RecGridSelf(), [])
  const onRefresh = useOnRefresh()
  useRefresh({ tab, debug, fetcher: refreshForHome, self })

  const { items, refreshError, showSkeleton } = self.useStore()
  const { refreshing } = recSelf.useStore()

  const skeletonPlaceholders = useMemo(() => range(10).map(() => crypto.randomUUID()), [])
  const displaySkeleton = !items.length || (refreshing && showSkeleton)
  const cardBorderCss = useCardBorderCss()

  const gridClassName = clsx(
    gridClassNames.videoGrid,
    gridClassNames.gridTemplateColumnsUsingVarCol,
    gridClassNames.videoGridBiliFeed4,
    gridClassNames.videoGridLimitRows,
  )

  // 失败了给个重试, 避免一直 skeleton
  if (!items.length && refreshError && !refreshing) {
    return (
      <div className='flex items-center gap-x-10px py-20px'>
        <span className='opacity-70'>推荐加载失败</span>
        <Button size='small' onClick={() => onRefresh('refresh')}>
          重试
        </Button>
      </div>
    )
  }

  if (displaySkeleton) {
    return (
      <div className={gridClassName}>
        {skeletonPlaceholders.map((id) => (
          <VideoCard key={id} tab={tab} loading={true} />
        ))}
      </div>
    )
  }

  return (
    <div className={gridClassName}>
      {items.map((item) => {
        // 内嵌模式空间有限, 不渲染分隔符
        if (item.api === EApiType.Separator) return null
        return (
          <VideoCard
            key={item.uniqId}
            item={item}
            tab={tab}
            baseCss={cardBorderCss}
            recSharedEmitter={recSelf.recSharedEmitter}
          />
        )
      })}
    </div>
  )
})
