import type { IPersonConfig } from '@/types/storeType'
import { describe, expect, it } from 'vitest'
import { defaultPrizeList } from '@/store/data'
import { buildTicketPersons } from '@/utils/ticketAlias'
import {
    buildWinnerDates,
    buildWinnerPrizeOptions,
    buildWinnerRecords,
    filterWinnerRecords,
    groupWinnerRecordsByPerson,
} from '@/utils/winnerQuery'

function setupData() {
    const all: IPersonConfig[] = buildTicketPersons({ startNo: 1, endNo: 20, padLength: 3 })
    const prizeList = JSON.parse(JSON.stringify(defaultPrizeList)) as IPersonConfig['prizeName'] extends never ? never : import('@/types/storeType').IPrizeConfig[]

    // p0 中三等奖 + 一等奖（多奖项）
    all[0].isWin = true
    all[0].prizeId = ['001', '003']
    all[0].prizeName = ['三等奖', '一等奖']
    all[0].prizeTime = ['2027-01-10 18:00:00', '2027-01-10 20:00:00']

    // p1 中两次不同时间的临时奖? 同临时奖不可重复，改为两个不同临时奖（prizeId 不同）
    all[1].isWin = true
    all[1].prizeId = ['TEMP_A', 'TEMP_B']
    all[1].prizeName = ['嘉宾红包', '加抽抽奖']
    all[1].prizeTime = ['2027-01-10 19:00:00', '2027-01-11 10:00:00']

    // p2 中三等奖
    all[2].isWin = true
    all[2].prizeId = ['001']
    all[2].prizeName = ['三等奖']
    all[2].prizeTime = ['2027-01-10 18:00:00']

    return { all, prizeList }
}

describe('winnerQuery records & options', () => {
    it('flattens prize arrays aligned with names and times and flags temp prizes', () => {
        const { all, prizeList } = setupData()
        const records = buildWinnerRecords(all, prizeList)
        expect(records).toHaveLength(5)
        const p0First = records.find(r => r.recordKey.endsWith('::0') && r.personId === all[0].id)!
        expect(p0First.prizeName).toBe('三等奖')
        expect(p0First.prizeTime).toBe('2027-01-10 18:00:00')
        expect(p0First.isTemp).toBe(false)
        const tempRec = records.find(r => r.prizeId === 'TEMP_A')!
        expect(tempRec.isTemp).toBe(true)
        expect(tempRec.prizeName).toBe('嘉宾红包')
    })

    it('aggregates prize filter options with winner counts and dates', () => {
        const { all, prizeList } = setupData()
        const records = buildWinnerRecords(all, prizeList)
        const opts = buildWinnerPrizeOptions(records, prizeList)
        expect(opts.find(o => o.value === '001')?.count).toBe(2)
        expect(opts.find(o => o.value === '003')?.count).toBe(1)
        expect(opts.find(o => o.value === 'TEMP_A')?.label).toContain('临时')
        expect(opts.find(o => o.value === '002')?.count).toBe(0)

        const dates = buildWinnerDates(records)
        expect(dates[0].value).toBe('2027-01-11') // 最新日期在前
        expect(dates.find(d => d.value === '2027-01-10')?.count).toBe(4)
    })
})

describe('winnerQuery filters, sort & grouping', () => {
    it('filters by keyword, prizeId and date, and sorts numeric ticket codes', () => {
        const { all, prizeList } = setupData()
        const records = buildWinnerRecords(all, prizeList)

        const byPrize = filterWinnerRecords(records, { keyword: '', prizeId: '001', date: '', sortBy: 'codeAsc' })
        expect(byPrize).toHaveLength(2)
        expect(byPrize.map(r => r.uid)).toEqual(['001', '003'])

        const byKeyword = filterWinnerRecords(records, { keyword: all[1].name.toLowerCase(), prizeId: 'ALL', date: '', sortBy: 'timeDesc' })
        expect(byKeyword).toHaveLength(2)
        expect(byKeyword.every(r => r.uid === all[1].uid)).toBe(true)

        const byDate = filterWinnerRecords(records, { keyword: '', prizeId: 'ALL', date: '2027-01-11', sortBy: 'timeDesc' })
        expect(byDate).toHaveLength(1)
        expect(byDate[0].prizeName).toBe('加抽抽奖')

        const byTimeDesc = filterWinnerRecords(records, { keyword: '', prizeId: 'ALL', date: '', sortBy: 'timeDesc' })
        expect(byTimeDesc[0].prizeName).toBe('加抽抽奖')
    })

    it('groups filtered records per person with latest time', () => {
        const { all, prizeList } = setupData()
        const records = buildWinnerRecords(all, prizeList)
        const groups = groupWinnerRecordsByPerson(records)
        expect(groups).toHaveLength(3)
        const g0 = groups.find(g => String(g.personId) === String(all[0].id))!
        expect(g0.records).toHaveLength(2)
        expect(g0.latestTime).toBe('2027-01-10 20:00:00')
    })
})
