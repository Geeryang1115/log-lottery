import type { IPersonConfig, IPrizeConfig } from '@/types/storeType'
import type { DrawBatchRecord } from '@/store/lotteryRecord'
import { toRaw } from 'vue'
import { IndexDb } from '@/utils/dexie'

export interface RevokeTarget {
    personId: number | string
    prizeId: number | string
}

export interface PersonStoreLike {
    personConfig: {
        allPersonList: IPersonConfig[]
        alreadyPersonList: IPersonConfig[]
    }
}

export interface PrizeStoreLike {
    prizeConfig: {
        prizeList: IPrizeConfig[]
        currentPrize: IPrizeConfig
        temporaryPrize: IPrizeConfig
    }
    setCurrentPrize: (prize: IPrizeConfig) => void
}

export interface RecordStoreLike {
    records: DrawBatchRecord[]
    markRevoked: (id: string) => void
}

function clonePlain<T>(data: T): T {
    return JSON.parse(JSON.stringify(toRaw(data)))
}

function findPersonIndex(list: IPersonConfig[], personId: number | string): number {
    return list.findIndex(item => String(item.id) === String(personId))
}

function findPrizeInStore(prizeStore: PrizeStoreLike, prizeId: number | string, isTemporaryHint = false): IPrizeConfig | undefined {
    const found = prizeStore.prizeConfig.prizeList.find(item => String(item.id) === String(prizeId))
    if (found) {
        return found
    }
    const temp = prizeStore.prizeConfig.temporaryPrize
    if (temp && temp.id !== '' && String(temp.id) === String(prizeId)) {
        return temp
    }
    if (isTemporaryHint && String(prizeStore.prizeConfig.currentPrize?.id) === String(prizeId)) {
        return prizeStore.prizeConfig.currentPrize
    }
    return undefined
}

/**
 * 纯数据层撤销：针对每条目标移除该人员对应奖项的最后一次中奖记录，并回退奖项计数。
 * 若该人员已不持有该奖项（如已被单独撤销或重复撤销），自动跳过，保证幂等。
 */
export function applyPrizeRevoke(
    allPersonList: IPersonConfig[],
    prizeStore: PrizeStoreLike,
    targets: RevokeTarget[],
    isTemporaryHint = false,
): { revokedCount: number, affectedPersons: IPersonConfig[], reopenedPrizes: IPrizeConfig[] } {
    let revokedCount = 0
    const affectedMap = new Map<string, IPersonConfig>()
    const reopenedMap = new Map<string, IPrizeConfig>()

    for (const target of targets) {
        const personIdx = findPersonIndex(allPersonList, target.personId)
        if (personIdx === -1) {
            continue
        }
        const person = allPersonList[personIdx]
        const prizeIds = person.prizeId || []
        let occurrenceIdx = -1
        for (let i = prizeIds.length - 1; i >= 0; i--) {
            if (String(prizeIds[i]) === String(target.prizeId)) {
                occurrenceIdx = i
                break
            }
        }
        if (occurrenceIdx === -1) {
            continue
        }

        prizeIds.splice(occurrenceIdx, 1)
        if (Array.isArray(person.prizeName) && occurrenceIdx < person.prizeName.length) {
            person.prizeName.splice(occurrenceIdx, 1)
        }
        if (Array.isArray(person.prizeTime) && occurrenceIdx < person.prizeTime.length) {
            person.prizeTime.splice(occurrenceIdx, 1)
        }
        person.isWin = prizeIds.length > 0
        affectedMap.set(String(person.id), person)
        revokedCount++

        const prize = findPrizeInStore(prizeStore, target.prizeId, isTemporaryHint)
        if (prize) {
            prize.isUsedCount = Math.max(0, (prize.isUsedCount || 0) - 1)
            const countList = prize.separateCount?.countList
            if (Array.isArray(countList) && countList.length > 0) {
                for (let i = countList.length - 1; i >= 0; i--) {
                    if (countList[i].isUsedCount > 0) {
                        countList[i].isUsedCount--
                        break
                    }
                }
            }
            prize.isUsed = typeof prize.count === 'number' ? prize.isUsedCount >= prize.count : false
            reopenedMap.set(String(prize.id), prize)
        }
    }

    syncCurrentPrizeAfterRevoke(prizeStore, [...reopenedMap.values()])

    return {
        revokedCount,
        affectedPersons: [...affectedMap.values()],
        reopenedPrizes: [...reopenedMap.values()],
    }
}

function syncCurrentPrizeAfterRevoke(prizeStore: PrizeStoreLike, reopenedPrizes: IPrizeConfig[]) {
    const current = prizeStore.prizeConfig.currentPrize
    for (const p of reopenedPrizes) {
        if (current && String(current.id) === String(p.id) && current !== p) {
            current.isUsedCount = p.isUsedCount
            current.isUsed = p.isUsed
            current.separateCount = p.separateCount
        }
    }
    const currentExhausted = !current || current.isUsed || (typeof current.count === 'number' && current.isUsedCount >= current.count)
    if (currentExhausted && reopenedPrizes.length) {
        prizeStore.setCurrentPrize(reopenedPrizes[0])
    }
}

/**
 * 按人员维度重建中奖明细快照（每人一条，携带其全部奖项数组，id 唯一）
 */
export function rebuildAlreadyPersonList(allPersonList: IPersonConfig[]): IPersonConfig[] {
    return allPersonList
        .filter(item => item.isWin && item.prizeId && item.prizeId.length > 0)
        .map(item => clonePlain(item))
}

let personDbInstance: IndexDb | null = null
function getPersonDb(): IndexDb {
    if (!personDbInstance) {
        personDbInstance = new IndexDb('person', ['allPersonList', 'alreadyPersonList'], 1, ['createTime'])
    }
    return personDbInstance
}

export async function persistPersonsToDb(personStore: PersonStoreLike, affectedPersons: IPersonConfig[]) {
    const db = getPersonDb() as any
    const allTable = db.dbStore.table('allPersonList')
    const detailTable = db.dbStore.table('alreadyPersonList')

    const rows = affectedPersons.map(person => clonePlain(person))
    if (rows.length) {
        await allTable.bulkPut(rows)
    }
    const winnersSnapshot = rebuildAlreadyPersonList(personStore.personConfig.allPersonList)
    await detailTable.clear()
    if (winnersSnapshot.length) {
        await detailTable.bulkPut(winnersSnapshot)
    }
}

export interface UndoOptions {
    skipDbSync?: boolean
}

export async function revokeBatch(
    recordId: string,
    personStore: PersonStoreLike,
    prizeStore: PrizeStoreLike,
    recordStore: RecordStoreLike,
    options: UndoOptions = {},
): Promise<number> {
    const record = recordStore.records.find(item => item.id === recordId)
    if (!record || record.revoked) {
        return 0
    }
    const targets: RevokeTarget[] = record.winners.map(w => ({
        personId: w.personId,
        prizeId: record.prizeId,
    }))
    const { revokedCount, affectedPersons } = applyPrizeRevoke(
        personStore.personConfig.allPersonList,
        prizeStore,
        targets,
        record.isTemporary,
    )
    personStore.personConfig.alreadyPersonList = rebuildAlreadyPersonList(personStore.personConfig.allPersonList)
    recordStore.markRevoked(recordId)

    if (!options.skipDbSync) {
        await persistPersonsToDb(personStore, affectedPersons)
    }
    return revokedCount
}

export async function revokeSelectedFromBatch(
    recordId: string,
    personIds: Array<number | string>,
    personStore: PersonStoreLike,
    prizeStore: PrizeStoreLike,
    recordStore: RecordStoreLike,
    options: UndoOptions = {},
): Promise<number> {
    const record = recordStore.records.find(item => item.id === recordId)
    if (!record || record.revoked || !personIds.length) {
        return 0
    }
    const selectedSet = new Set(personIds.map(id => String(id)))
    const targets: RevokeTarget[] = []
    for (const w of record.winners) {
        if (selectedSet.has(String(w.personId))) {
            targets.push({ personId: w.personId, prizeId: record.prizeId })
        }
    }
    const { revokedCount, affectedPersons } = applyPrizeRevoke(
        personStore.personConfig.allPersonList,
        prizeStore,
        targets,
        record.isTemporary,
    )
    if (revokedCount > 0) {
        const removedIds = new Set(affectedPersons.map(p => String(p.id)))
        record.winners = record.winners.filter(w => !removedIds.has(String(w.personId)))
        if (record.winners.length === 0) {
            recordStore.markRevoked(recordId)
        }
    }
    personStore.personConfig.alreadyPersonList = rebuildAlreadyPersonList(personStore.personConfig.allPersonList)
    if (!options.skipDbSync && revokedCount > 0) {
        await persistPersonsToDb(personStore, affectedPersons)
    }
    return revokedCount
}

export async function revokePersonPrize(
    personId: number | string,
    personStore: PersonStoreLike,
    prizeStore: PrizeStoreLike,
    specificPrizeId?: number | string,
    options: UndoOptions = {},
): Promise<number> {
    const list = personStore.personConfig.allPersonList
    const person = list[findPersonIndex(list, personId)]
    if (!person || !person.prizeId || !person.prizeId.length) {
        return 0
    }
    const prizeId = specificPrizeId !== undefined
        ? specificPrizeId
        : person.prizeId[person.prizeId.length - 1]
    const isTemp = !prizeStore.prizeConfig.prizeList.some(p => String(p.id) === String(prizeId))

    const { revokedCount, affectedPersons } = applyPrizeRevoke(
        list,
        prizeStore,
        [{ personId, prizeId }],
        isTemp,
    )
    personStore.personConfig.alreadyPersonList = rebuildAlreadyPersonList(list)
    if (!options.skipDbSync && revokedCount > 0) {
        await persistPersonsToDb(personStore, affectedPersons)
    }
    return revokedCount
}

export interface RevokeAllStoreLike {
    personStore: PersonStoreLike
    prizeStore: PrizeStoreLike
    recordStore: {
        records: DrawBatchRecord[]
        clearRecords?: () => void
    }
}

/**
 * 全部撤销：将所有中奖人员/券号退回未中奖池，清零所有正式/临时奖计数与分段计数，清空批次记录。
 * 保留人员名单本身、奖项配置参数与界面主题配置。
 */
export async function revokeAllDrawResults(
    personStore: PersonStoreLike,
    prizeStore: PrizeStoreLike,
    recordStore: { records: DrawBatchRecord[], clearRecords?: () => void },
    options: UndoOptions = {},
): Promise<{ clearedPersons: number, clearedTimes: number }> {
    const allPersons = personStore.personConfig.allPersonList
    let clearedTimes = 0
    let clearedPersons = 0

    for (const person of allPersons) {
        const times = person.prizeId?.length || 0
        if (times > 0 || person.isWin) {
            clearedPersons++
            clearedTimes += times
        }
        person.isWin = false
        person.prizeId = []
        person.prizeName = []
        person.prizeTime = []
    }
    personStore.personConfig.alreadyPersonList = []

    for (const prize of prizeStore.prizeConfig.prizeList) {
        prize.isUsedCount = 0
        prize.isUsed = false
        if (Array.isArray(prize.separateCount?.countList)) {
            prize.separateCount.countList.forEach(seg => seg.isUsedCount = 0)
        }
    }
    if (prizeStore.prizeConfig.prizeList.length > 0) {
        prizeStore.setCurrentPrize(prizeStore.prizeConfig.prizeList[0])
    }

    const temp = prizeStore.prizeConfig.temporaryPrize
    if (temp) {
        temp.isShow = false
        temp.isUsed = false
        temp.isUsedCount = 0
        if (Array.isArray(temp.separateCount?.countList)) {
            temp.separateCount.countList.forEach(seg => seg.isUsedCount = 0)
        }
    }

    if (recordStore.clearRecords) {
        recordStore.clearRecords()
    }
    else {
        recordStore.records.splice(0, recordStore.records.length)
    }

    if (!options.skipDbSync) {
        const db = getPersonDb() as any
        const allTable = db.dbStore.table('allPersonList')
        const detailTable = db.dbStore.table('alreadyPersonList')
        const rows = allPersons.map(p => clonePlain(p))
        if (rows.length) {
            await allTable.bulkPut(rows)
        }
        await detailTable.clear()
    }

    return { clearedPersons, clearedTimes }
}
