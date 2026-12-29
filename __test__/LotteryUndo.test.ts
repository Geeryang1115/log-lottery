import type { IPersonConfig, IPrizeConfig } from '@/types/storeType'
import type { PrizeStoreLike } from '@/utils/lotteryUndo'
import { describe, expect, it, vi } from 'vitest'
import { getRandomElements } from '@/views/Home/utils/random'
import { applyPrizeRevoke, rebuildAlreadyPersonList, revokeBatch, revokePersonPrize, revokeSelectedFromBatch } from '@/utils/lotteryUndo'
import { dataUrlToBlob, validateFullBackup } from '@/utils/backup'

function makePerson(id: string, name: string): IPersonConfig {
    return {
        id,
        uid: `U-${id}`,
        uuid: id,
        name,
        department: '研发部',
        identity: '工程师',
        avatar: '',
        isWin: false,
        x: 1,
        y: 1,
        createTime: '2026-12-29 10:00:00',
        updateTime: '2026-12-29 10:00:00',
        prizeName: [],
        prizeId: [],
        prizeTime: [],
    }
}

function makePrize(id: string, name: string, count: number, separateCounts?: number[]): IPrizeConfig {
    return {
        id,
        name,
        sort: 1,
        isAll: false,
        count,
        isUsedCount: 0,
        picture: { id: '0', name, url: '' },
        separateCount: {
            enable: true,
            countList: (separateCounts || []).map((c, idx) => ({ id: String(idx), count: c, isUsedCount: 0 })),
        },
        desc: '',
        isShow: true,
        isUsed: false,
        frequency: 1,
    }
}

function makePrizeStore(prizes: IPrizeConfig[], current?: IPrizeConfig): PrizeStoreLike & { setCurrentPrize: ReturnType<typeof vi.fn> } {
    const setCurrentPrize = vi.fn((p: IPrizeConfig) => {
        store.prizeConfig.currentPrize = p
    })
    const store: any = {
        prizeConfig: {
            prizeList: prizes,
            currentPrize: current || prizes[0],
            temporaryPrize: { id: '', name: '' } as IPrizeConfig,
        },
        setCurrentPrize,
    }
    return store
}

function simulateCommit(persons: IPersonConfig[], prize: IPrizeConfig, winners: IPersonConfig[], countListIdx?: number) {
    winners.forEach((w) => {
        const target = persons.find(p => p.id === w.id)!
        target.isWin = true
        target.prizeId.push(prize.id as string)
        target.prizeName.push(prize.name)
        target.prizeTime.push('2026-12-29 11:00:00')
    })
    prize.isUsedCount += winners.length
    if (countListIdx !== undefined && prize.separateCount.countList[countListIdx]) {
        prize.separateCount.countList[countListIdx].isUsedCount += winners.length
    }
    if (prize.isUsedCount >= prize.count) {
        prize.isUsed = true
    }
}

describe('lottery revoke logic', () => {
    it('revokes a whole batch, returns winners to non-winners and rolls back counters', async () => {
        const p1 = makePrize('P1', '一等奖', 3, [2, 1])
        const p2 = makePrize('P2', '二等奖', 5)
        const prizeStore = makePrizeStore([p1, p2])
        const persons = [makePerson('1', '张三'), makePerson('2', '李四'), makePerson('3', '王五'), makePerson('4', '赵六')]
        simulateCommit(persons, p1, persons.slice(0, 2), 0)
        simulateCommit(persons, p1, persons.slice(2, 3), 1)
        p1.isUsedCount = 3
        p1.isUsed = true

        const personStore = { personConfig: { allPersonList: persons, alreadyPersonList: [] } }
        const records = [{
            id: 'batch-1',
            prizeId: 'P1',
            prizeName: '一等奖',
            time: '2026-12-29 11:00:00',
            isTemporary: false,
            winners: persons.slice(0, 3).map(w => ({ personId: w.id, name: w.name, uid: w.uid })),
            revoked: false,
        }]
        const recordStore = { records, markRevoked: (id: string) => records.forEach(r => { if (r.id === id) r.revoked = true }) }

        const count = await revokeBatch('batch-1', personStore, prizeStore, recordStore, { skipDbSync: true })
        expect(count).toBe(3)
        expect(p1.isUsedCount).toBe(0)
        expect(p1.isUsed).toBe(false)
        expect(p1.separateCount.countList.map(i => i.isUsedCount)).toEqual([0, 0])
        expect(persons.every(p => !p.isWin && p.prizeId.length === 0)).toBe(true)
        expect(personStore.personConfig.alreadyPersonList).toHaveLength(0)
        expect(records[0].revoked).toBe(true)

        // 再次撤销同一批次应当幂等
        const again = await revokeBatch('batch-1', personStore, prizeStore, recordStore, { skipDbSync: true })
        expect(again).toBe(0)
        expect(p1.isUsedCount).toBe(0)
    })

    it('only removes target prize for multi-prize winner and keeps other prize intact', () => {
        const p1 = makePrize('P1', '一等奖', 2)
        const p2 = makePrize('P2', '二等奖', 2)
        const prizeStore = makePrizeStore([p1, p2])
        const person = makePerson('1', '张三')
        const other = makePerson('2', '李四')
        simulateCommit([person, other], p1, [person])
        simulateCommit([person], p2, [person])

        expect(person.prizeId).toEqual(['P1', 'P2'])
        expect(p2.isUsedCount).toBe(1)

        const result = applyPrizeRevoke([person, other], prizeStore, [{ personId: '1', prizeId: 'P1' }])
        expect(result.revokedCount).toBe(1)
        expect(person.prizeId).toEqual(['P2'])
        expect(person.prizeName).toEqual(['二等奖'])
        expect(person.prizeTime).toHaveLength(1)
        expect(person.isWin).toBe(true)
        expect(p1.isUsedCount).toBe(0)
        expect(p2.isUsedCount).toBe(1)
        expect(rebuildAlreadyPersonList([person, other])).toHaveLength(1)
    })

    it('revokePersonPrize without specific id revokes latest prize only', async () => {
        const p1 = makePrize('P1', '幸运奖', 3)
        const p2 = makePrize('P2', '特等奖', 2)
        const prizeStore = makePrizeStore([p1, p2])
        const person = makePerson('1', '张三')
        simulateCommit([person], p1, [person])
        simulateCommit([person], p2, [person])

        const personStore = { personConfig: { allPersonList: [person], alreadyPersonList: [person] } }
        const count = await revokePersonPrize('1', personStore, prizeStore, undefined, { skipDbSync: true })
        expect(count).toBe(1)
        expect(person.prizeId).toEqual(['P1'])
        expect(person.prizeName).toEqual(['幸运奖'])
        expect(p2.isUsedCount).toBe(0)
        expect(p1.isUsedCount).toBe(1)
        expect(person.isWin).toBe(true)
    })

    it('partial revoke keeps prize counters and pool eligibility consistent with no-repeat rule', () => {
        const prize = makePrize('P1', '幸运奖', 10)
        const prizeStore = makePrizeStore([prize])
        const all = Array.from({ length: 20 }, (_, i) => makePerson(String(i + 1), `员工${i + 1}`))
        const drawn = getRandomElements(all, 6)
        simulateCommit(all, prize, drawn)

        const notPersonListBefore = all.filter(p => !p.isWin)
        expect(notPersonListBefore).toHaveLength(14)

        // 撤销 2 个中奖人
        applyPrizeRevoke(all, prizeStore, [
            { personId: drawn[0].id, prizeId: 'P1' },
            { personId: drawn[1].id, prizeId: 'P1' },
        ])
        const notPersonListAfter = all.filter(p => !p.isWin)
        expect(notPersonListAfter).toHaveLength(16)
        expect(prize.isUsedCount).toBe(4)

        // 重复移除同一个人不存在的奖项，不重复扣减
        const repeat = applyPrizeRevoke(all, prizeStore, [{ personId: drawn[0].id, prizeId: 'P1' }])
        expect(repeat.revokedCount).toBe(0)
        expect(prize.isUsedCount).toBe(4)
    })

    it('switches currentPrize back to reopened prize when current prize is exhausted', () => {
        const p1 = makePrize('P1', '一等奖', 1)
        const p2 = makePrize('P2', '二等奖', 1)
        const winner1 = makePerson('1', '张三')
        const winner9 = makePerson('9', '中奖者')
        simulateCommit([winner1], p1, [winner1])
        simulateCommit([winner9], p2, [winner9])
        const prizeStore = makePrizeStore([p1, p2], p2)

        applyPrizeRevoke([winner1], prizeStore, [{ personId: '1', prizeId: 'P1' }])
        expect(p1.isUsed).toBe(false)
        expect(prizeStore.prizeConfig.currentPrize.id).toBe('P1')
    })
})

describe('backup helpers', () => {
    it('validates backup structure strictly', () => {
        expect(validateFullBackup(null).valid).toBe(false)
        expect(validateFullBackup({ allPersonList: [] }).valid).toBe(false)
        expect(validateFullBackup({ allPersonList: [], prizeConfig: {}, globalConfig: {} }).valid).toBe(true)
    })

    it('converts base64 data URL back to Blob with original bytes', () => {
        const raw = 'logo-lottery-binary'
        const base64 = btoa(raw)
        const blob = dataUrlToBlob(`data:image/png;base64,${base64}`)
        expect(blob.type).toBe('image/png')
        expect(blob.size).toBe(raw.length)
    })
})

describe('partial revoke from committed batch', () => {
    it('revokes only selected unclaimed winners and composes cleanly with later full undo', async () => {
        const prize = makePrize('P1', '三等奖', 20, [20])
        const prizeStore = makePrizeStore([prize])
        const persons = Array.from({ length: 10 }, (_, i) => makePerson(String(i + 1), `员工${i + 1}`))
        simulateCommit(persons, prize, persons)
        prize.separateCount.countList[0].isUsedCount = 10

        const personStore = { personConfig: { allPersonList: persons, alreadyPersonList: persons.slice() } }
        const records = [{
            id: 'b-partial',
            prizeId: 'P1',
            prizeName: '三等奖',
            time: '2027-01-01 12:00:00',
            isTemporary: false,
            winners: persons.map(w => ({ personId: w.id, name: w.name, uid: w.uid })),
            revoked: false,
        }]
        const recordStore = { records, markRevoked: (id: string) => records.forEach(r => { if (r.id === id) r.revoked = true }) }

        const removed = await revokeSelectedFromBatch('b-partial', [persons[0].id, persons[1].id, persons[2].id], personStore, prizeStore, recordStore, { skipDbSync: true })
        expect(removed).toBe(3)
        expect(prize.isUsedCount).toBe(7)
        expect(prize.separateCount.countList[0].isUsedCount).toBe(7)
        expect(records[0].winners).toHaveLength(7)
        expect(records[0].revoked).toBe(false)
        expect(persons.slice(0, 3).every(p => !p.isWin && p.prizeId.length === 0)).toBe(true)
        expect(persons.slice(3).every(p => p.isWin && p.prizeId.length === 1)).toBe(true)
        expect(personStore.personConfig.alreadyPersonList).toHaveLength(7)

        const restRemoved = await revokeBatch('b-partial', personStore, prizeStore, recordStore, { skipDbSync: true })
        expect(restRemoved).toBe(7)
        expect(prize.isUsedCount).toBe(0)
        expect(prize.separateCount.countList[0].isUsedCount).toBe(0)
        expect(records[0].revoked).toBe(true)
        expect(persons.every(p => !p.isWin)).toBe(true)
    })
})

describe('revokeAllDrawResults (全部撤销)', () => {
    it('clears all winners and prize counters while keeping roster and config', async () => {
        const { revokeAllDrawResults } = await import('@/utils/lotteryUndo')
        const p1 = makePrize('P1', '三等奖', 10, [5, 5])
        p1.isUsedCount = 5
        p1.separateCount.countList[0].isUsedCount = 5
        p1.isUsed = false
        const p2 = makePrize('P2', '二等奖', 5)
        p2.isUsedCount = 5
        p2.isUsed = true
        const prizeStore = makePrizeStore([p1, p2], { id: 'P1' } as IPrizeConfig)
        prizeStore.prizeConfig.temporaryPrize = { ...makePrize('T1', '临时奖', 6), isShow: true, isUsedCount: 4 } as IPrizeConfig

        const a = makePerson('1', '张三')
        a.isWin = true
        a.prizeId = ['P1']
        a.prizeName = ['三等奖']
        a.prizeTime = ['2027-01-01 10:00:00']
        const b = makePerson('2', '李四')
        b.isWin = true
        b.prizeId = ['P1', 'P2']
        b.prizeName = ['三等奖', '二等奖']
        b.prizeTime = ['2027-01-01 10:00:00', '2027-01-01 11:00:00']
        const c = makePerson('3', '王五') // 未中奖保留原样

        const persons = [a, b, c]
        const personStore = { personConfig: { allPersonList: persons, alreadyPersonList: [a, b] } }
        const records = [{ id: 'b1' } as any, { id: 'b2' } as any]
        const recordStore = { records, clearRecords: () => { records.length = 0 } }

        const res = await revokeAllDrawResults(personStore, prizeStore, recordStore, { skipDbSync: true })
        expect(res).toEqual({ clearedPersons: 2, clearedTimes: 3 })
        expect(persons.every(p => !p.isWin && p.prizeId.length === 0 && p.prizeName.length === 0 && p.prizeTime.length === 0)).toBe(true)
        expect(persons).toHaveLength(3) // 名单本身保留
        expect(personStore.personConfig.alreadyPersonList).toEqual([])
        expect(p1.isUsedCount).toBe(0)
        expect(p2.isUsedCount).toBe(0)
        expect(p2.isUsed).toBe(false)
        expect(p1.separateCount.countList.map(s => s.isUsedCount)).toEqual([0, 0])
        expect(prizeStore.prizeConfig.currentPrize.id).toBe('P1')
        expect(prizeStore.prizeConfig.temporaryPrize.isShow).toBe(false)
        expect(records.length).toBe(0)

        const again = await revokeAllDrawResults(personStore, prizeStore, recordStore, { skipDbSync: true })
        expect(again).toEqual({ clearedPersons: 0, clearedTimes: 0 })
    })
})
