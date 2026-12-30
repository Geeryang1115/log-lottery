import type { IPrizeConfig } from '@/types/storeType'
import { SINGLE_TIME_MAX_PERSON_COUNT } from '@/constant/config'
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

export function resolveUniversalBatch(poolSize: number, batchTarget: number, tableLength: number) {
    if (poolSize <= 0) {
        return { luckyCount: 0, empty: true }
    }
    const maxStageBatch = Math.max(1, Math.min(60, tableLength - 1))
    return {
        luckyCount: Math.min(Math.max(1, batchTarget), maxStageBatch, poolSize),
        empty: false,
    }
}

export function getPrizeBatchTarget(prize: IPrizeConfig): number {
    const customCount = prize.separateCount
    if (customCount && customCount.enable && customCount.countList.length > 0) {
        for (let i = 0; i < customCount.countList.length; i++) {
            if (customCount.countList[i].isUsedCount < customCount.countList[i].count) {
                return customCount.countList[i].count - customCount.countList[i].isUsedCount
            }
        }
    }
    return Math.max(0, (prize.count || 0) - (prize.isUsedCount || 0))
}

export function getNextDrawCount(prize: IPrizeConfig | null | undefined, poolSize: number, tableLength = 119): number {
    if (!prize || prize.isUsed || poolSize <= 0) {
        return 0
    }
    const batchTarget = getPrizeBatchTarget(prize)
    if (prize.isUniversal) {
        return resolveUniversalBatch(poolSize, batchTarget, tableLength).luckyCount
    }
    return Math.min(SINGLE_TIME_MAX_PERSON_COUNT, batchTarget)
}
