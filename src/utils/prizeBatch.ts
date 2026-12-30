import type { IPrizeConfig } from '@/types/storeType'
import { buildSegmentsForBatch } from '@/hooks/useTemporaryLottery'

export function getPrizeBatchSize(prize: IPrizeConfig): number {
    const list = prize.separateCount?.countList
    if (list && list.length > 0) {
        return list[0].count
    }
    return Math.max(1, prize.count || 1)
}

export function applyPrizeBatchSize(prize: IPrizeConfig, size: number) {
    const total = Math.max(1, Math.floor(Number(prize.count) || 1))
    const batch = Math.min(total, Math.max(1, Math.floor(Number(size) || total)))
    prize.separateCount = {
        enable: true,
        countList: buildSegmentsForBatch(total, batch, prize.isUsedCount || 0),
    }
}

export function describePrizeBatches(prize: IPrizeConfig): string {
    const list = prize.separateCount?.countList
    if (!list || list.length === 0) {
        return '按默认单次上限分批'
    }
    if (list.every(s => s.count === list[0].count)) {
        return `每次 ${list[0].count} 个 · 共 ${list.length} 批`
    }
    return `末批 ${list[list.length - 1].count} 个 · 共 ${list.length} 批`
}

export function resolveUniversalBatch(poolSize: number, usedCount: number, tableLength: number) {
    const safeUsed = Math.max(0, usedCount || 0)
    if (poolSize <= 0) {
        return { luckyCount: 0, totalCount: safeUsed, empty: true }
    }
    const maxStageBatch = Math.max(1, Math.min(60, tableLength - 1))
    return {
        luckyCount: Math.min(poolSize, maxStageBatch),
        totalCount: safeUsed + poolSize,
        empty: false,
    }
}
