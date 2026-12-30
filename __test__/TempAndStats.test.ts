import type { IPersonConfig, IPrizeConfig } from '@/types/storeType'
import type { DrawBatchRecord } from '@/store/lotteryRecord'
import { describe, expect, it } from 'vitest'
import { defaultPrizeList } from '@/store/data'
import { buildTicketPersons } from '@/utils/ticketAlias'
import { computeLotteryStats, findTicketsByCode } from '@/utils/stats'
import { buildSegmentsForBatch, getFirstUnusedOfficialPrize } from '@/hooks/useTemporaryLottery'
import { applyPrizeBatchSize, describePrizeBatches, getNextDrawCount, getPrizeBatchSize, resolveUniversalBatch } from '@/utils/prizeBatch'
import { filterExcludedPersons, isTicketExcluded } from '@/utils/ticketExclude'

describe('ticket exclusion rules hard guard', () => {
    it('distinguishes exact code exclusion from contains-digit exclusion', () => {
        expect(isTicketExcluded('004', ['4'], [])).toBe(true)
        expect(isTicketExcluded('14', ['4'], [])).toBe(false)
        expect(isTicketExcluded('14', [], ['4'])).toBe(true)
        expect(isTicketExcluded('004', [], ['4'])).toBe(true)
        expect(isTicketExcluded('12', [], ['4'])).toBe(false)
    })

    it('filters residual excluded tickets out of stats and pool metrics', () => {
        const unfiltered200 = buildTicketPersons({ startNo: 1, endNo: 200, padLength: 3 })
        const poolFiltered = filterExcludedPersons(unfiltered200, [], ['4'])
        expect(poolFiltered.length).toBe(162)
        expect(poolFiltered.every(p => !p.uid.includes('4'))).toBe(true)

        const prizes = JSON.parse(JSON.stringify(defaultPrizeList)) as IPrizeConfig[]
        const stats = computeLotteryStats(unfiltered200, prizes, { id: '' } as IPrizeConfig, [], { excludeDigits: ['4'] })
        expect(stats.summary.totalTickets).toBe(162)
        expect(stats.summary.unwonTickets).toBe(162)
        expect(stats.prizeRows[0].eligibleRemaining).toBe(162)
    })
})

describe('prize batch editing & universal prize plan', () => {
    it('rebuilds batch sizes while preserving already-drawn progress', () => {
        const prize = JSON.parse(JSON.stringify(defaultPrizeList[0])) as IPrizeConfig
        prize.isUsedCount = 12
        applyPrizeBatchSize(prize, 5)
        expect(getPrizeBatchSize(prize)).toBe(5)
        expect(prize.separateCount.countList.reduce((s, x) => s + x.count, 0)).toBe(40)
        expect(prize.separateCount.countList.reduce((s, x) => s + x.isUsedCount, 0)).toBe(12)
        expect(describePrizeBatches(prize)).toBe('每次 5 个 · 共 8 批')

        applyPrizeBatchSize(prize, 99)
        expect(getPrizeBatchSize(prize)).toBe(40)
    })

    it('plans universal draws using configured batch size with safe stage cap', () => {
        expect(resolveUniversalBatch(80, 36, 119)).toEqual({ luckyCount: 36, empty: false })
        expect(resolveUniversalBatch(150, 200, 119)).toEqual({ luckyCount: 60, empty: false })
        expect(resolveUniversalBatch(50, 80, 119)).toEqual({ luckyCount: 50, empty: false })
        expect(resolveUniversalBatch(0, 80, 119)).toEqual({ luckyCount: 0, empty: true })
        expect(resolveUniversalBatch(50, 80, 30).luckyCount).toBeLessThan(30)
    })

    it('computes next draw count shown on stage consistently with batch plan', () => {
        const prize = JSON.parse(JSON.stringify(defaultPrizeList[0])) as IPrizeConfig
        expect(getNextDrawCount(prize, 162, 119)).toBe(10)
        prize.separateCount.countList[0].isUsedCount = 10
        expect(getNextDrawCount(prize, 162, 119)).toBe(10)
        prize.separateCount.countList = [{ id: '0', count: 15, isUsedCount: 0 }, { id: '1', count: 25, isUsedCount: 0 }]
        expect(getNextDrawCount(prize, 162, 119)).toBe(15)

        const universal = { ...prize, isUniversal: true, count: 100, isUsedCount: 0, separateCount: { enable: false, countList: [] } }
        expect(getNextDrawCount(universal, 80, 119)).toBe(60)
        expect(getNextDrawCount(universal, 30, 119)).toBe(30)
        expect(getNextDrawCount({ ...prize, isUsed: true }, 162, 119)).toBe(0)
    })
})

describe('temporary prize segment helper', () => {
    it('splits total into draw batches summing to total and distributes used count', () => {
        const segs = buildSegmentsForBatch(10, 3, 4)
        expect(segs.map(s => s.count)).toEqual([3, 3, 3, 1])
        expect(segs.map(s => s.isUsedCount)).toEqual([3, 1, 0, 0])
        expect(segs.reduce((s, x) => s + x.isUsedCount, 0)).toBe(4)

        const exact = buildSegmentsForBatch(6, 3, 0)
        expect(exact.map(s => s.count)).toEqual([3, 3])
    })

    it('finds next unused official prize correctly', () => {
        const prizes = JSON.parse(JSON.stringify(defaultPrizeList)) as IPrizeConfig[]
        prizes[0].isUsedCount = 40
        prizes[0].isUsed = true
        expect(getFirstUnusedOfficialPrize(prizes)?.name).toBe('二等奖')
        expect(getFirstUnusedOfficialPrize([])).toBeNull()
    })
})

describe('computeLotteryStats & ticket lookup', () => {
    it('counts unique winners vs total win times and keeps historical temp prizes', () => {
        const all = buildTicketPersons({ startNo: 1, endNo: 120, padLength: 3 })
        const official = JSON.parse(JSON.stringify(defaultPrizeList)) as IPrizeConfig[]

        // 10 人中了三等奖
        for (let i = 0; i < 10; i++) {
            all[i].isWin = true
            all[i].prizeId.push('001')
            all[i].prizeName.push('三等奖')
            all[i].prizeTime.push('2027-01-01 10:00:00')
        }
        official[0].isUsedCount = 10

        // 4 人中了临时奖（其中前 2 人重复中过三等奖，isAll=true 场景）
        for (let i = 0; i < 4; i++) {
            const p = all[i + 8]
            p.isWin = true
            p.prizeId.push('TEMP_99')
            p.prizeName.push('嘉宾红包奖')
            p.prizeTime.push('2027-01-01 10:30:00')
        }

        const tempActive: IPrizeConfig = {
            ...JSON.parse(JSON.stringify(official[0])),
            id: 'TEMP_99',
            name: '嘉宾红包奖',
            count: 6,
            isUsedCount: 4,
            isAll: true,
            isShow: true,
            separateCount: { enable: true, countList: [{ id: '0', count: 3, isUsedCount: 3 }, { id: '1', count: 3, isUsedCount: 1 }] },
        }
        const records: DrawBatchRecord[] = [
            { id: 'r2', prizeId: 'TEMP_99', prizeName: '嘉宾红包奖', time: '2027-01-01 10:30:00', isTemporary: true, winners: [], revoked: false },
            { id: 'r1', prizeId: '001', prizeName: '三等奖', time: '2027-01-01 10:00:00', isTemporary: false, winners: [], revoked: false },
        ]

        const stats = computeLotteryStats(all, official, tempActive, records)
        expect(stats.summary.totalTickets).toBe(120)
        expect(stats.summary.wonTickets).toBe(12) // 12 个独立券号中奖
        expect(stats.summary.totalWinTimes).toBe(14) // 但一共中出 14 人次
        expect(stats.summary.unwonTickets).toBe(108)
        expect(stats.summary.activeBatches).toBe(2)

        const officialRow = stats.prizeRows.find(r => r.id === '001')!
        expect(officialRow.usedCount).toBe(10)
        expect(officialRow.remainCount).toBe(30)

        const tempRow = stats.prizeRows.find(r => String(r.id) === 'TEMP_99')!
        expect(tempRow.isTemp).toBe(true)
        expect(tempRow.status).toBe('running')
        expect(tempRow.usedCount).toBe(4)
        expect(tempRow.eligibleRemaining).toBe(120 - 4) // isAll=true 只排除已中本临时奖的 4 人

        // 临时奖结束并从舞台移除后，历史记录仍然统计出来
        const closedTemp: IPrizeConfig = { ...tempActive, isShow: false }
        const statsAfterClose = computeLotteryStats(all, official, closedTemp, records)
        const historyRow = statsAfterClose.prizeRows.find(r => r.status === 'history')!
        expect(historyRow.name).toBe('嘉宾红包奖')
        expect(historyRow.usedCount).toBe(4)

        // 券号核验查询
        const targetCode = all[8].uid
        const found = findTicketsByCode(all, targetCode)
        expect(found[0].uid).toBe(targetCode)
        expect(found[0].prizeName).toEqual(['三等奖', '嘉宾红包奖'])
    })

    it('flags insufficient remaining ticket pool', () => {
        const all = buildTicketPersons({ startNo: 1, endNo: 20, padLength: 3 })
        for (let i = 0; i < 18; i++) {
            all[i].isWin = true
            all[i].prizeId.push('001')
            all[i].prizeName.push('三等奖')
        }
        const official = JSON.parse(JSON.stringify(defaultPrizeList)) as IPrizeConfig[]
        official[0].isUsedCount = 18
        const stats = computeLotteryStats(all, official, { id: '' } as IPrizeConfig, [])
        const row = stats.prizeRows.find(r => r.id === '001')!
        expect(row.remainCount).toBe(22)
        expect(row.eligibleRemaining).toBe(2)
        expect(row.poolEnough).toBe(false)
    })
})
