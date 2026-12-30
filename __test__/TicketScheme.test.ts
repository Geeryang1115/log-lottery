import type { IPersonConfig, IPrizeConfig } from '@/types/storeType'
import { describe, expect, it } from 'vitest'
import { defaultPrizeList } from '@/store/data'
import { getRandomElements } from '@/views/Home/utils/random'
import { initTableData } from '@/views/Home/utils/table'
import { buildTicketPersons, formatTicketCode, getAutoTicketAlias, getTicketEasterEgg } from '@/utils/ticketAlias'

function clonePrizes(): IPrizeConfig[] {
    return JSON.parse(JSON.stringify(defaultPrizeList))
}

// 与原 startLottery / continueLottery 中计算 luckyCount 及回写计数的规则保持一致
function runNextBatch(prize: IPrizeConfig, pool: IPersonConfig[], allPersons: IPersonConfig[]) {
    const SINGLE_TIME_MAX_PERSON_COUNT = 40
    let luckyCount = SINGLE_TIME_MAX_PERSON_COUNT
    let leftover = prize.count - prize.isUsedCount
    const customCount = prize.separateCount
    if (customCount && customCount.enable && customCount.countList.length > 0) {
        for (let i = 0; i < customCount.countList.length; i++) {
            if (customCount.countList[i].isUsedCount < customCount.countList[i].count) {
                leftover = customCount.countList[i].count - customCount.countList[i].isUsedCount
                break
            }
        }
    }
    luckyCount = leftover < luckyCount ? leftover : luckyCount
    const winners = getRandomElements(pool, luckyCount)
    winners.forEach((w) => {
        const target = allPersons.find(p => p.id === w.id)!
        target.isWin = true
        target.prizeId.push(prize.id as string)
        target.prizeName.push(prize.name)
        pool.splice(pool.findIndex(p => p.id === w.id), 1)
    })
    if (customCount && customCount.enable && customCount.countList.length > 0) {
        for (let i = 0; i < customCount.countList.length; i++) {
            if (customCount.countList[i].isUsedCount < customCount.countList[i].count) {
                customCount.countList[i].isUsedCount += luckyCount
                break
            }
        }
    }
    prize.isUsedCount += luckyCount
    if (prize.isUsedCount >= prize.count) {
        prize.isUsed = true
        prize.isUsedCount = prize.count
    }
    return luckyCount
}

describe('standard four-tier prize scheme (40 / 20 / 3 / 1)', () => {
    it('draws 10 at a time for 3rd and 2nd prizes, then 3 and 1, with zero duplicate winners', () => {
        const prizes = clonePrizes()
        expect(prizes.map(p => [p.name, p.count])).toEqual([
            ['三等奖', 40],
            ['二等奖', 20],
            ['一等奖', 3],
            ['特等奖', 1],
        ])
        expect(prizes[0].separateCount.countList.map(c => c.count)).toEqual([10, 10, 10, 10])
        expect(prizes[1].separateCount.countList.map(c => c.count)).toEqual([10, 10])

        const persons = buildTicketPersons({ startNo: 1, endNo: 120, padLength: 3 })
        const notPersonList = () => persons.filter(p => !p.isWin)

        const batchSizes: number[] = []
        let current = prizes[0]
        while (!prizes.every(p => p.isUsed)) {
            batchSizes.push(runNextBatch(current, notPersonList(), persons))
            if (current.isUsed) {
                const next = prizes.find(p => !p.isUsed)
                if (next) {
                    current = next
                }
            }
        }

        expect(batchSizes).toEqual([10, 10, 10, 10, 10, 10, 3, 1])
        const winners = persons.filter(p => p.isWin)
        expect(winners).toHaveLength(64)
        expect(new Set(winners.map(w => w.id)).size).toBe(64)
        expect(persons.filter(p => !p.isWin)).toHaveLength(120 - 64)
    })
})

describe('initTableData non-mutation regression', () => {
    it('never mutates source person id/x/y when pool >= rowCount * 7', () => {
        const persons = buildTicketPersons({ startNo: 1, endNo: 150, padLength: 3 })
        const originalIds = persons.map(p => p.id)
        const table = initTableData({ allPersonList: persons, rowCount: 17 })
        expect(table.length).toBe(119)
        expect(persons.map(p => p.id)).toEqual(originalIds)
        expect(persons.every(p => p.isWin === false && p.prizeId.length === 0)).toBe(true)
    })

    it('does not duplicate ticket codes when pool is smaller than card slots', () => {
        const persons = buildTicketPersons({ startNo: 1, endNo: 200, padLength: 3, excludeDigits: ['4'] })
        const smallPool = persons.slice(0, 40)
        const table = initTableData({ allPersonList: smallPool, rowCount: 17 })
        expect(table.length).toBe(40)
        expect(new Set(table.map(p => p.uid)).size).toBe(40)
        expect(table.every(p => !p.uid.includes('4'))).toBe(true)
    })
})

describe('ticket code generator & aliases', () => {
    it('generates padded numeric codes with exclusions and auto-attached fun names', () => {
        const list = buildTicketPersons({ startNo: 1, endNo: 10, padLength: 3, excludeCodes: ['004'] })
        expect(list).toHaveLength(9)
        expect(list[0].uid).toBe('001')
        expect(list.some(p => p.uid === '004')).toBe(false)
        expect(list.every(p => p.name && p.name.length > 0)).toBe(true)
        expect(list.every(p => p.identity && p.identity.length > 0)).toBe(true)
        expect(new Set(list.map(p => p.id)).size).toBe(9)
        expect(list.every(p => !p.isWin && p.prizeId.length === 0)).toBe(true)
    })

    it('excludes codes containing specified digits', () => {
        const list = buildTicketPersons({ startNo: 1, endNo: 50, padLength: 2, excludeDigits: ['4'] })
        expect(list.some(p => p.uid.includes('4'))).toBe(false)
        expect(list).toHaveLength(50 - 14)
        expect(list[0].uid).toBe('01')

        const multi = buildTicketPersons({ startNo: 1, endNo: 20, excludeDigits: ['4', '7'] })
        expect(multi.map(p => p.uid)).toEqual(['1', '2', '3', '5', '6', '8', '9', '10', '11', '12', '13', '15', '16', '18', '19', '20'])
    })

    it('supports guest naming mode and deterministic alias', () => {
        const list = buildTicketPersons({ startNo: 5, endNo: 5, padLength: 3, aliasMode: 'guest' })
        expect(list[0].uid).toBe('005')
        expect(list[0].name).toBe('嘉宾 005')
        expect(getAutoTicketAlias('088')).toBe(getAutoTicketAlias('088'))
        expect(formatTicketCode(12)).toBe('12')
        expect(formatTicketCode(' 0012 ')).toBe('0012')
        expect(formatTicketCode('15.0')).toBe('15')
    })

    it('detects code-rule easter eggs independent of random drops', () => {
        expect(getTicketEasterEgg('888', false).egg).toBe(true)
        expect(getTicketEasterEgg('666', false).label).toBe('六六大顺')
        expect(getTicketEasterEgg('8888', false).egg).toBe(true)
        expect(getTicketEasterEgg('123', false).label).toBe('顺子吉兆')
        expect(getTicketEasterEgg('42', false).egg).toBe(false)
        expect(getTicketEasterEgg('42', false).isCodeRule).toBe(false)
    })
})
