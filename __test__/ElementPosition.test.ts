import { describe, it, expect } from 'vitest'
import { useElementPosition } from '@/hooks/useElement'

describe('useElementPosition', () => {
  it('works for totalCount = 40 without throwing', () => {
    const element = {} as any
    const count = 10
    const totalCount = 40
    const cardSize = { width: 140, height: 200 }
    const windowSize = { width: 800, height: 600 }
    const cardIndex = 0

    const result = useElementPosition(element, count, totalCount, cardSize, windowSize, cardIndex)
    expect(result).toHaveProperty('xTable')
    expect(result).toHaveProperty('yTable')
    expect(result).toHaveProperty('scale')
    expect(typeof result.scale).toBe('number')
  })
})
describe('winner card safe-area centering', () => {
  const cardSize = { width: 140, height: 200 }

  it('keeps 10 cards horizontally centered, row 0 above row 1, and group centered in safe band', async () => {
    const { getRevealPxPerWorld, getWinnerSafeBand } = await import('@/hooks/useElement')
    const windowSize = { width: 1600, height: 900 }
    const positions = Array.from({ length: 10 }, (_, i) =>
      useElementPosition({} as any, 17, 10, cardSize, windowSize, i))
    const pxPerWorld = getRevealPxPerWorld(windowSize)
    const band = getWinnerSafeBand(windowSize)

    // 横向对称居中
    const xs = positions.map(p => p.xTable)
    const meanX = (Math.min(...xs) + Math.max(...xs)) / 2
    expect(Math.abs(meanX)).toBeLessThan(1e-6)

    // 第 0 行 y 高于第 1 行，且行列顺序不乱
    expect(positions[0].yTable).toBeGreaterThan(positions[5].yTable)
    expect(positions[0].xTable).toBeLessThan(positions[4].xTable)
    expect(positions[0].yTable).toBeCloseTo(positions[4].yTable, 6)

    // 网格世界中心换算回屏幕 Y 恰好等于安全区中心
    const meanY = (Math.max(...positions.map(p => p.yTable)) + Math.min(...positions.map(p => p.yTable))) / 2
    const groupCenterScreenY = windowSize.height / 2 - meanY * pxPerWorld
    expect(Math.abs(groupCenterScreenY - band.centerScreenY)).toBeLessThan(0.5)

    // 最上排卡片顶边不低于安全区顶部，最下排卡片底边不高于安全区底部
    const halfScreenCardH = (cardSize.height * positions[0].scale * pxPerWorld) / 2
    const topEdgeScreenY = (windowSize.height / 2 - Math.max(...positions.map(p => p.yTable)) * pxPerWorld) - halfScreenCardH
    const bottomEdgeScreenY = (windowSize.height / 2 - Math.min(...positions.map(p => p.yTable)) * pxPerWorld) + halfScreenCardH
    expect(topEdgeScreenY).toBeGreaterThanOrEqual(band.topSafePx - 1)
    expect(bottomEdgeScreenY).toBeLessThanOrEqual(band.bottomSafePx + 1)
  })

  it('scales down gracefully for large batches so they stay inside safe band', async () => {
    const { getRevealPxPerWorld, getWinnerSafeBand } = await import('@/hooks/useElement')
    const windowSize = { width: 1440, height: 800 }
    const positions = Array.from({ length: 20 }, (_, i) =>
      useElementPosition({} as any, 17, 20, cardSize, windowSize, i))
    const pxPerWorld = getRevealPxPerWorld(windowSize)
    const band = getWinnerSafeBand(windowSize)
    const halfH = (cardSize.height * positions[0].scale * pxPerWorld) / 2
    const topEdge = windowSize.height / 2 - Math.max(...positions.map(p => p.yTable)) * pxPerWorld - halfH
    const bottomEdge = windowSize.height / 2 - Math.min(...positions.map(p => p.yTable)) * pxPerWorld + halfH
    expect(topEdge).toBeGreaterThanOrEqual(band.topSafePx - 1)
    expect(bottomEdge).toBeLessThanOrEqual(band.bottomSafePx + 1)
  })
})
