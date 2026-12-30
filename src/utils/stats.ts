import type { IPersonConfig, IPrizeConfig } from '@/types/storeType'
import type { DrawBatchRecord } from '@/store/lotteryRecord'
import dayjs from 'dayjs'
import * as XLSX from 'xlsx'
import { formatTicketCode } from '@/utils/ticketAlias'
import { filterExcludedPersons, isTicketExcluded } from '@/utils/ticketExclude'

export type PrizeStatus = 'done' | 'running' | 'notStarted' | 'history'

export interface PrizeStatRow {
    key: string
    id: number | string
    name: string
    isTemp: boolean
    status: PrizeStatus
    isAll: boolean
    totalCount: number
    usedCount: number
    remainCount: number
    progress: number
    batchesDesc: string
    eligibleRemaining: number
    poolEnough: boolean
}

export interface StatsSummary {
    totalTickets: number
    wonTickets: number
    unwonTickets: number
    winRate: number
    totalWinTimes: number
    activeBatches: number
    revokedBatches: number
    lastDrawTime: string
}

export interface LotteryStatsResult {
    summary: StatsSummary
    prizeRows: PrizeStatRow[]
}

function describeBatches(prize: IPrizeConfig): string {
    const segs = prize.separateCount?.countList
    if (segs && segs.length > 0) {
        if (segs.every(s => s.count === segs[0].count)) {
            return `${segs[0].count} 个/次 × ${segs.length} 次`
        }
        return `分段 ${segs.map(s => s.count).join('/')}`
    }
    return `整批抽（剩余一次抽）`
}

export function computeLotteryStats(
    allPersons: IPersonConfig[],
    prizeList: IPrizeConfig[],
    temporaryPrize: IPrizeConfig,
    records: DrawBatchRecord[],
    excludeRules?: { excludeCodes?: string[], excludeDigits?: string[] },
): LotteryStatsResult {
    const excludeCodes = excludeRules?.excludeCodes || []
    const excludeDigits = excludeRules?.excludeDigits || []
    const effectivePersons = filterExcludedPersons(allPersons, excludeCodes, excludeDigits)
    const totalTickets = effectivePersons.length
    const wonTickets = effectivePersons.filter(p => p.isWin).length
    const unwonTickets = effectivePersons.filter(p => !p.isWin).length
    const winRate = totalTickets > 0 ? Math.round((wonTickets * 1000) / totalTickets) / 10 : 0
    const totalWinTimes = effectivePersons.reduce((sum, p) => sum + (p.prizeId?.length || 0), 0)
    const activeBatches = records.filter(r => !r.revoked).length
    const revokedBatches = records.filter(r => r.revoked).length
    const lastDrawTime = records.find(r => !r.revoked)?.time || records[0]?.time || '—'

    const officialIds = new Set(prizeList.map(p => String(p.id)))
    const activeTempId = temporaryPrize && temporaryPrize.isShow ? String(temporaryPrize.id) : ''

    const prizeRows: PrizeStatRow[] = prizeList.map((p) => {
        const usedCount = p.isUsedCount || 0
        const totalCount = p.count || 0
        const remainCount = Math.max(0, totalCount - usedCount)
        const isAll = Boolean(p.isAll)
        const eligibleRemaining = isAll
            ? effectivePersons.filter(person => !(person.prizeId || []).some(id => String(id) === String(p.id))).length
            : unwonTickets
        const status: PrizeStatus = p.isUsed || (totalCount > 0 && usedCount >= totalCount)
            ? 'done'
            : usedCount > 0 ? 'running' : 'notStarted'
        return {
            key: String(p.id),
            id: p.id,
            name: p.name,
            isTemp: false,
            status,
            isAll,
            totalCount,
            usedCount,
            remainCount,
            progress: totalCount > 0 ? Math.min(100, Math.round((usedCount / totalCount) * 1000) / 10) : 0,
            batchesDesc: describeBatches(p),
            eligibleRemaining,
            poolEnough: remainCount === 0 || eligibleRemaining >= remainCount,
        }
    })

    if (activeTempId) {
        // 临时奖以人员实际持有奖项数为准，并与界面引用同步
        const tempCount = temporaryPrize.isUsedCount || countPrizeOccurrences(allPersons, temporaryPrize.id)
        const isAll = Boolean(temporaryPrize.isAll)
        const eligibleRemaining = isAll
            ? effectivePersons.filter(person => !(person.prizeId || []).some(id => String(id) === String(temporaryPrize.id))).length
            : unwonTickets
        const totalCount = temporaryPrize.count || 0
        const remainCount = Math.max(0, totalCount - tempCount)
        prizeRows.push({
            key: `temp-${activeTempId}`,
            id: temporaryPrize.id,
            name: temporaryPrize.name || '临时奖',
            isTemp: true,
            status: temporaryPrize.isUsed || (totalCount > 0 && tempCount >= totalCount) ? 'done' : tempCount > 0 ? 'running' : 'notStarted',
            isAll,
            totalCount,
            usedCount: tempCount,
            remainCount,
            progress: totalCount > 0 ? Math.min(100, Math.round((tempCount / totalCount) * 1000) / 10) : 0,
            batchesDesc: describeBatches(temporaryPrize),
            eligibleRemaining,
            poolEnough: remainCount === 0 || eligibleRemaining >= remainCount,
        })
    }

    // 历史临时奖（已结束/已从舞台移除，但人员身上仍有中奖记录）
    const historicalIds = new Set<string>()
    for (const person of allPersons) {
        for (const id of person.prizeId || []) {
            const key = String(id)
            if (!officialIds.has(key) && key !== activeTempId) {
                historicalIds.add(key)
            }
        }
    }
    for (const rec of records) {
        if (!rec.revoked && !officialIds.has(String(rec.prizeId)) && String(rec.prizeId) !== activeTempId) {
            historicalIds.add(String(rec.prizeId))
        }
    }

    const historyRows: PrizeStatRow[] = []
    for (const hid of historicalIds) {
        const usedCount = countPrizeOccurrences(allPersons, hid)
        let name = ''
        for (const person of allPersons) {
            const idx = (person.prizeId || []).findIndex(id => String(id) === hid)
            if (idx !== -1 && person.prizeName?.[idx]) {
                name = person.prizeName[idx]
                break
            }
        }
        if (!name) {
            name = records.find(r => String(r.prizeId) === hid)?.prizeName || '历史临时奖'
        }
        const batchCount = records.filter(r => !r.revoked && String(r.prizeId) === hid).length
        historyRows.push({
            key: `history-${hid}`,
            id: hid,
            name,
            isTemp: true,
            status: 'history',
            isAll: false,
            totalCount: usedCount,
            usedCount,
            remainCount: 0,
            progress: 100,
            batchesDesc: `${batchCount} 个批次`,
            eligibleRemaining: 0,
            poolEnough: true,
        })
    }

    return {
        summary: {
            totalTickets,
            wonTickets,
            unwonTickets,
            winRate,
            totalWinTimes,
            activeBatches,
            revokedBatches,
            lastDrawTime,
        },
        prizeRows: [...prizeRows, ...historyRows],
    }
}

function countPrizeOccurrences(allPersons: IPersonConfig[], prizeId: number | string): number {
    const target = String(prizeId)
    let count = 0
    for (const p of allPersons) {
        for (const id of p.prizeId || []) {
            if (String(id) === target) {
                count++
            }
        }
    }
    return count
}

export function findTicketsByCode(allPersons: IPersonConfig[], query: string): IPersonConfig[] {
    const q = formatTicketCode(query)
    if (!q) {
        return []
    }
    const lowerQ = q.toLowerCase()
    const matched = allPersons.filter(p => String(p.uid ?? '').toLowerCase().includes(lowerQ))
    matched.sort((a, b) => {
        const ea = String(a.uid) === q ? 0 : 1
        const eb = String(b.uid) === q ? 0 : 1
        return ea - eb
    })
    return matched.slice(0, 60)
}

export function exportStatsExcel(stats: LotteryStatsResult, allPersons: IPersonConfig[], excludeRules?: { excludeCodes?: string[], excludeDigits?: string[] }) {
    const wb = XLSX.utils.book_new()

    const summaryRows = [
        { 指标: '券号总数', 数值: stats.summary.totalTickets },
        { 指标: '已中奖券号数', 数值: stats.summary.wonTickets },
        { 指标: '未中奖券号数', 数值: stats.summary.unwonTickets },
        { 指标: '中奖券号占比(%)', 数值: stats.summary.winRate },
        { 指标: '中奖总人次', 数值: stats.summary.totalWinTimes },
        { 指标: '有效抽奖批次数', 数值: stats.summary.activeBatches },
        { 指标: '已撤销批次数', 数值: stats.summary.revokedBatches },
        { 指标: '导出时间', 数值: dayjs().format('YYYY-MM-DD HH:mm:ss') },
    ]
    const summaryWs = XLSX.utils.json_to_sheet(summaryRows)
    XLSX.utils.book_append_sheet(wb, summaryWs, '总体概览')

    const statusLabelMap: Record<PrizeStatus, string> = {
        notStarted: '未开始',
        running: '进行中',
        done: '已抽完',
        history: '历史临时奖',
    }
    const prizeRows = stats.prizeRows.map(r => ({
        奖项名称: r.name,
        类型: r.isTemp ? '临时奖' : '正式奖',
        总名额: r.totalCount,
        已抽人次: r.usedCount,
        剩余名额: r.remainCount,
        完成度百分比: r.progress,
        抽取方式: r.batchesDesc,
        当前可参与券号数: r.isTemp && r.status === 'history' ? '-' : r.eligibleRemaining,
        状态: statusLabelMap[r.status],
    }))
    const prizeWs = XLSX.utils.json_to_sheet(prizeRows)
    XLSX.utils.book_append_sheet(wb, prizeWs, '奖项统计')

    const detailRows: Array<Record<string, string | number>> = []
    for (const p of allPersons) {
        if (!p.prizeId || !p.prizeId.length) {
            continue
        }
        p.prizeId.forEach((pid, idx) => {
            detailRows.push({
                券号: formatTicketCode(p.uid),
                名称: p.name || '',
                中奖奖项: p.prizeName?.[idx] || '',
                中奖时间: p.prizeTime?.[idx] || '',
                是否临时奖: prizeListOrTempIsTemp(stats, pid),
            })
        })
    }
    const detailWs = XLSX.utils.json_to_sheet(detailRows)
    XLSX.utils.book_append_sheet(wb, detailWs, '中奖券号明细')

    const unwonRows = allPersons.filter(p => !p.isWin && !isTicketExcluded(p.uid, excludeRules?.excludeCodes || [], excludeRules?.excludeDigits || [])).map(p => ({
        券号: formatTicketCode(p.uid),
        附名: p.name || '',
        称号: p.identity || '',
    }))
    const unwonWs = XLSX.utils.json_to_sheet(unwonRows)
    XLSX.utils.book_append_sheet(wb, unwonWs, '未中奖券号')

    XLSX.writeFile(wb, `抽奖统计报表-${dayjs().format('YYYYMMDD-HHmmss')}.xlsx`)
}

function prizeListOrTempIsTemp(stats: LotteryStatsResult, prizeId: number | string): string {
    const found = stats.prizeRows.find(r => String(r.id) === String(prizeId))
    return found && found.isTemp ? '是' : '否'
}
