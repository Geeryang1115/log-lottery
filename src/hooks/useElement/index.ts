import type { IPersonConfig } from '@/types/storeType'
import { rgba } from '@/utils/color'
import { formatTicketCode, getAutoTicketAlias } from '@/utils/ticketAlias'

interface IUseElementStyle {
    element: any
    person: IPersonConfig
    index: number
    patternList: number[]
    patternColor: string
    cardColor: string
    cardSize: { width: number, height: number }
    scale: number
    textSize: number
    mod: 'default' | 'lucky' | 'sphere'
    type?: 'add' | 'change'
    ticketMode?: boolean
    eggLabel?: string
}

export function useElementStyle(props: IUseElementStyle) {
    const { element, person, index, patternList, patternColor, cardColor, cardSize, scale, textSize, mod, type, ticketMode = false, eggLabel = '' } = props
    element.style.borderRadius = mod === 'lucky' ? '16px' : '12px'
    element.style.overflow = 'hidden'
    element.style.boxSizing = 'border-box'
    if (mod === 'lucky') {
        element.style.background = 'linear-gradient(160deg, #3D2D0C 0%, #191408 48%, #2C2008 100%)'
        element.style.border = eggLabel ? '2.5px solid #FFE082' : `2px solid ${rgba(cardColor, 0.95)}`
        element.style.boxShadow = eggLabel
            ? `0 0 38px rgba(255, 224, 130, 0.9), 0 0 90px rgba(245, 180, 30, 0.55), inset 0 0 26px rgba(255, 215, 80, 0.35)`
            : `0 0 30px ${rgba(cardColor, 0.65)}, 0 0 70px ${rgba(cardColor, 0.3)}, inset 0 0 22px ${rgba(cardColor, 0.25)}`
    }
    else if (patternList.includes(index + 1) && mod === 'default') {
        element.style.background = `linear-gradient(145deg, ${rgba(patternColor, 0.34)}, rgba(10, 10, 12, 0.95))`
        element.style.border = `1px solid ${rgba(cardColor, 0.6)}`
        element.style.boxShadow = `0 0 18px ${rgba(cardColor, 0.35)}, inset 0 0 12px ${rgba(patternColor, 0.2)}`
    }
    else {
        element.style.background = `linear-gradient(145deg, rgba(30, 26, 14, 0.94) 0%, rgba(12, 12, 14, 0.95) 60%, rgba(22, 18, 9, 0.94) 100%)`
        element.style.border = `1px solid ${rgba(cardColor, 0.45)}`
        element.style.boxShadow = `0 0 14px ${rgba(cardColor, 0.22)}, inset 0 0 10px ${rgba(cardColor, 0.08)}`
    }
    element.style.width = `${cardSize.width * scale}px`
    element.style.height = `${cardSize.height * scale}px`
    element.className = mod === 'lucky' ? 'lucky-element-card' : 'element-card'
    if (mod === 'lucky' && eggLabel) {
        element.classList.add('easter-egg-card')
    }
    if (type === 'add') {
        element.addEventListener('mouseenter', (ev: MouseEvent) => {
            const target = ev.target as HTMLElement
            target.style.border = `1px solid ${rgba(cardColor, 0.75)}`
            target.style.boxShadow = `0 0 12px ${rgba(cardColor, 0.75)}`
        })
        element.addEventListener('mouseleave', (ev: MouseEvent) => {
            const target = ev.target as HTMLElement
            target.style.border = `1px solid ${rgba(cardColor, 0.25)}`
            target.style.boxShadow = `0 0 12px ${rgba(cardColor, 0.5)}`
        })
    }

    const codeChild = element.children[0]
    const nameChild = element.children[1]
    const detailChild = element.children[2]
    const hasUid = person.uid !== undefined && person.uid !== null && String(person.uid) !== ''
    const uidText = hasUid ? formatTicketCode(person.uid) : ''

    if (ticketMode) {
        const len = Math.max(1, uidText ? uidText.length : 3)
        const cardW = cardSize.width * scale
        const cardH = cardSize.height * scale
        const letterSpacingEm = 0.03
        // 粗体数字单字宽约 0.64em，按卡片可用内宽反推字号，保证 4 位及以上号码在任意缩放下都不被裁切
        const maxTextW = cardW - Math.max(8, cardW * 0.12)
        const numSizeByWidth = maxTextW / (0.64 * len + letterSpacingEm * Math.max(0, len - 1))
        const numSize = Math.min(cardH * (mod === 'lucky' ? 0.27 : 0.25), numSizeByWidth)
        codeChild.style.display = 'block'
        codeChild.style.top = '15%'
        codeChild.style.left = '0'
        codeChild.style.right = '0'
        codeChild.style.width = '100%'
        codeChild.style.padding = '0'
        codeChild.style.textAlign = 'center'
        codeChild.style.fontSize = `${numSize}px`
        codeChild.style.fontWeight = '800'
        codeChild.style.lineHeight = '1.2'
        codeChild.style.letterSpacing = `${numSize * letterSpacingEm}px`
        codeChild.style.whiteSpace = 'nowrap'
        codeChild.style.color = mod === 'lucky' ? '#FFF8DC' : '#FFE9A6'
        codeChild.style.textShadow = mod === 'lucky'
            ? '0 0 22px rgba(245, 208, 97, 1), 0 2px 6px rgba(0,0,0,0.9)'
            : '0 0 14px rgba(212, 175, 55, 0.75)'
        if (hasUid) {
            codeChild.textContent = uidText
        }

        nameChild.style.top = '50%'
        nameChild.style.fontSize = `${textSize * scale * (mod === 'lucky' ? 0.6 : 0.52)}px`
        nameChild.style.lineHeight = '1.4'
        nameChild.style.fontWeight = '700'
        nameChild.style.letterSpacing = '1px'
        nameChild.style.color = mod === 'lucky' ? '#F5D061' : '#E5C158'
        nameChild.style.textShadow = `0 0 12px ${rgba(cardColor, 0.65)}`
        if (person.name) {
            nameChild.textContent = person.name
        }
        else if (uidText) {
            nameChild.textContent = getAutoTicketAlias(uidText)
        }

        detailChild.style.display = 'block'
        detailChild.style.bottom = '9%'
        detailChild.style.textAlign = 'center'
        detailChild.style.fontSize = `${textSize * scale * 0.42}px`
        detailChild.style.lineHeight = '1.3'
        detailChild.style.color = eggLabel ? '#FFE082' : 'rgba(245, 208, 97, 0.78)'
        detailChild.textContent = eggLabel ? `★ ${eggLabel} ★` : (person.identity || '')
    }
    else {
        codeChild.style.display = 'block'
        codeChild.style.top = `${10 * scale}px`
        codeChild.style.left = 'auto'
        codeChild.style.right = `${20 * scale}px`
        codeChild.style.width = 'auto'
        codeChild.style.padding = '0'
        codeChild.style.textAlign = 'right'
        codeChild.style.fontSize = `${textSize * scale * 0.5}px`
        codeChild.style.fontWeight = '600'
        codeChild.style.lineHeight = 'normal'
        codeChild.style.letterSpacing = 'normal'
        codeChild.style.color = mod === 'lucky' ? 'rgba(245, 208, 97, 0.85)' : 'rgba(212, 175, 55, 0.65)'
        if (hasUid) {
            codeChild.textContent = person.uid
        }

        nameChild.style.top = `${40 * scale}px`
        nameChild.style.fontSize = `${textSize * scale * 0.78}px`
        nameChild.style.lineHeight = `${textSize * scale * 3}px`
        nameChild.style.fontWeight = 'bold'
        nameChild.style.letterSpacing = 'normal'
        nameChild.style.color = mod === 'lucky' ? '#FFF3B0' : '#F8E7B0'
        nameChild.style.textShadow = mod === 'lucky'
            ? `0 0 18px ${rgba(cardColor, 0.95)}, 0 2px 6px rgba(0, 0, 0, 0.9)`
            : `0 0 12px ${rgba(cardColor, 0.6)}`
        if (person.name) {
            nameChild.textContent = person.name
        }

        detailChild.style.bottom = `${15 * scale}px`
        detailChild.style.fontSize = `${textSize * scale * 0.5}px`
        detailChild.style.lineHeight = 'normal'
        detailChild.style.color = mod === 'lucky' ? 'rgba(255, 228, 150, 0.85)' : 'rgba(218, 198, 140, 0.72)'
        detailChild.innerHTML = ''
        if (person.department || person.identity) {
            detailChild.innerHTML = `${person.department ? person.department : ''}<br/>${person.identity ? person.identity : ''}`
        }
    }
    element.children[1].style.paddingLeft = '8px'
    element.children[1].style.paddingRight = '8px'
    element.children[1].style.boxSizing = 'border-box'
    if (element.children[3] && element.children[3].tagName === 'IMG' && person.avatar !== undefined) {
        element.children[3].src = person.avatar || ''
    }
    return element
}
interface CardRule {
    [key: number]: {
        maxLine: number
        scale: number
        rule: number[]
        length: number
    }
}
const cardRule: CardRule = {
    1: {
        maxLine: 5,
        scale: 2,
        rule: [1],
        length: 1,
    },
    2: {
        maxLine: 5,
        scale: 2,
        rule: [2],
        length: 1,
    },
    3: {
        maxLine: 5,
        scale: 2,
        rule: [3],
        length: 1,
    },
    4: {
        maxLine: 5,
        scale: 2,
        rule: [4],
        length: 1,
    },
    5: {
        maxLine: 5,
        scale: 2,
        rule: [5],
        length: 1,
    },
    6: {
        maxLine: 3,
        scale: 2,
        rule: [3, 3],
        length: 2,
    },
    7: {
        maxLine: 4,
        scale: 2,
        rule: [3, 4],
        length: 2,
    },
    8: {
        maxLine: 5,
        scale: 2,
        rule: [3, 5],
        length: 2,
    },
    9: {
        maxLine: 5,
        scale: 2,
        rule: [4, 5],
        length: 2,
    },
    10: {
        maxLine: 5,
        scale: 2,
        rule: [5, 5],
        length: 2,
    },
    11: {
        maxLine: 6,
        scale: 1.8,
        rule: [5, 6],
        length: 2,
    },
    12: {
        maxLine: 6,
        scale: 1.8,
        rule: [6, 6],
        length: 2,
    },
    13: {
        maxLine: 7,
        scale: 1.6,
        rule: [6, 7],
        length: 2,
    },
    14: {
        maxLine: 7,
        scale: 1.6,
        rule: [7, 7],
        length: 2,
    },
    15: {
        maxLine: 8,
        scale: 1.5,
        rule: [7, 8],
        length: 2,
    },
    16: {
        maxLine: 8,
        scale: 1.5,
        rule: [8, 8],
        length: 2,
    },
    17: {
        maxLine: 6,
        scale: 1.6,
        rule: [5, 6, 6],
        length: 3,
    },
    18: {
        maxLine: 6,
        scale: 1.6,
        rule: [6, 6, 6],
        length: 3,
    },
    19: {
        maxLine: 7,
        scale: 1.6,
        rule: [6, 6, 7],
        length: 3,
    },
    20: {
        maxLine: 5,
        scale: 1.6,
        rule: [6, 7, 7],
        length: 3,
    },
    21: {
        maxLine: 7,
        scale: 1.6,
        rule: [7, 7, 7],
        length: 3,
    },
    22: {
        maxLine: 8,
        scale: 1.5,
        rule: [7, 7, 8],
        length: 3,
    },
    23: {
        maxLine: 8,
        scale: 1.5,
        rule: [7, 8, 8],
        length: 3,
    },
    24: {
        maxLine: 8,
        scale: 1.5,
        rule: [8, 8, 8],
        length: 3,
    },
    25: {
        maxLine: 9,
        scale: 1.3,
        rule: [8, 8, 9],
        length: 3,
    },
    26: {
        maxLine: 9,
        scale: 1.3,
        rule: [8, 9, 9],
        length: 3,
    },
    27: {
        maxLine: 9,
        scale: 1.3,
        rule: [9, 9, 9],
        length: 3,
    },
    28: {
        maxLine: 10,
        scale: 1.2,
        rule: [9, 9, 10],
        length: 3,
    },
    29: {
        maxLine: 10,
        scale: 1.2,
        rule: [9, 10, 10],
        length: 3,
    },
    30: {
        maxLine: 10,
        scale: 1.2,
        rule: [10, 10, 10],
        length: 3,
    },
}
/**
 * @description 设置抽中卡片的位置
 */
function createRuleForCount(count: number, bandAspect = 2.2) {
    // 大批次按展示区宽高比决定列数并均匀分配行，避免固定行数把卡片压得过小
    const total = Math.max(1, count)
    const cols = Math.max(1, Math.min(total, Math.round(Math.sqrt(total * bandAspect * 1.35))))
    const rows = Math.max(1, Math.ceil(total / cols))
    const base = Math.floor(total / rows)
    let rem = total % rows
    const rule = Array.from({ length: rows }).fill(0).map(() => base + (rem > 0 ? (rem--, 1) : 0))
    return { maxLine: Math.max(...rule), scale: 1.2, rule, length: rows }
}

export interface WinnerSafeInsets {
    top?: number
    bottom?: number
    left?: number
    right?: number
}

// 与 useViewModel 中相机初始/复位 z 值及中奖卡落点 z 值保持一致
export const REVEAL_CAMERA_Z = 3000
export const REVEAL_CARD_Z = 1000
export const REVEAL_SCENE_FOV = 40

export function getRevealPxPerWorld(windowSize: { width: number, height: number }): number {
    const fovPx = (windowSize.height / 2) / Math.tan((REVEAL_SCENE_FOV * Math.PI) / 360)
    return fovPx / (REVEAL_CAMERA_Z - REVEAL_CARD_Z)
}

export function getWinnerSafeBand(windowSize: { width: number, height: number }, insets?: WinnerSafeInsets) {
    // 顶部避开揭晓横幅与券号调整条，底部避开「本轮抽取/已抽」胶囊与操作按钮，左右避开侧栏
    let topSafePx = insets?.top ?? Math.max(230, Math.round(windowSize.height * 0.24))
    let bottomSafePx = windowSize.height - (insets?.bottom ?? 170)
    const minBandH = Math.min(180, windowSize.height * 0.3)
    if (bottomSafePx - topSafePx < minBandH) {
        const mid = (topSafePx + bottomSafePx) / 2
        topSafePx = Math.max(8, mid - minBandH / 2)
        bottomSafePx = Math.min(windowSize.height - 8, mid + minBandH / 2)
    }
    let leftSafePx = insets?.left ?? 24
    let rightSafePx = insets?.right ?? 24
    if (leftSafePx + rightSafePx > windowSize.width - 120) {
        leftSafePx = 24
        rightSafePx = 24
    }
    const bandWidthPx = Math.max(120, windowSize.width - leftSafePx - rightSafePx)
    const centerScreenX = leftSafePx + (windowSize.width - leftSafePx - rightSafePx) / 2
    const centerScreenY = (topSafePx + bottomSafePx) / 2
    const heightPx = Math.max(120, bottomSafePx - topSafePx)
    return { topSafePx, bottomSafePx, leftSafePx, rightSafePx, centerScreenX, bandWidthPx, centerScreenY, heightPx }
}

export function useElementPosition(
    element: any,
    count: number,
    totalCount: number,
    cardSize: { width: number, height: number },
    windowSize: { width: number, height: number },
    cardIndex: number,
    safeInsets?: WinnerSafeInsets,
): {
    xTable: number
    yTable: number
    scale: number
} {
    const pxPerWorld = getRevealPxPerWorld(windowSize)
    const { centerScreenX, centerScreenY, heightPx: bandHeightPx, bandWidthPx } = getWinnerSafeBand(windowSize, safeInsets)
    const maxBandWidthPx = bandWidthPx * 0.96
    const bandAspect = bandHeightPx > 0 ? maxBandWidthPx / bandHeightPx : 2.2

    const ruleObj = cardRule[totalCount] ?? createRuleForCount(totalCount, bandAspect)
    const rowsRule = ruleObj.rule.length > 0 ? ruleObj.rule : [Math.max(1, totalCount)]
    const rowsCount = rowsRule.length
    const maxCols = Math.max(...rowsRule)

    const vGapRatio = 1.14
    const hGapRatio = 1.18
    const unitGridScreenH = ((rowsCount - 1) * vGapRatio + 1) * cardSize.height * pxPerWorld
    const unitGridScreenW = ((maxCols - 1) * hGapRatio + 1) * cardSize.width * pxPerWorld
    const sByHeight = unitGridScreenH > 0 ? bandHeightPx / unitGridScreenH : ruleObj.scale
    const sByWidth = unitGridScreenW > 0 ? maxBandWidthPx / unitGridScreenW : ruleObj.scale
    const scale = Math.max(0.04, Math.min(ruleObj.scale, sByHeight, sByWidth))

    const cardScreenW = cardSize.width * scale * pxPerWorld
    const cardScreenH = cardSize.height * scale * pxPerWorld
    const verticalSpacingScreen = cardScreenH * vGapRatio
    const horizontalSpacingScreen = cardScreenW * hGapRatio

    let currentRow = 0
    let cardIndexInRow = cardIndex
    let cumulativeCount = 0
    for (let i = 0; i < rowsRule.length; i++) {
        if (cardIndex < cumulativeCount + rowsRule[i]) {
            currentRow = i
            cardIndexInRow = cardIndex - cumulativeCount
            break
        }
        cumulativeCount += rowsRule[i]
    }
    const cardsInCurrentRow = rowsRule[currentRow] || maxCols

    // 行号 0 位于最上方（屏幕 Y 更小），世界坐标 y 向上为正故 yTable 更大
    const screenY = centerScreenY + (currentRow - (rowsCount - 1) / 2) * verticalSpacingScreen
    const screenX = centerScreenX + (cardIndexInRow - (cardsInCurrentRow - 1) / 2) * horizontalSpacingScreen

    const xTable = (screenX - windowSize.width / 2) / pxPerWorld
    const yTable = (windowSize.height / 2 - screenY) / pxPerWorld

    return { xTable, yTable, scale }
}
