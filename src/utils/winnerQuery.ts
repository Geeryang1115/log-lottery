import type { IPersonConfig, IPrizeConfig } from '@/types/storeType'
import dayjs from 'dayjs'
import * as XLSX from 'xlsx'
import { formatTicketCode } from '@/utils/ticketAlias'

export interface WinnerRecordItem {
    recordKey: string
    personId: number | string
    uid: string
    name: string
    department: string
    identity: string
    prizeId: string
    prizeName: string
    prizeTime: string
    isTemp: boolean
}

export interface WinnerPrizeOption {
    value: string
    name: string
    count: number
    isTemp: boolean
    label: string
}

export interface WinnerSummaryRow {
    personId: number | string
    uid: string
    name: string
    department: string
    records: WinnerRecordItem[]
    latestTime: string
}

export type WinnerSortMode = 'timeDesc' | 'timeAsc' | 'codeAsc'

export interface WinnerFilterParams {
    keyword: string
    prizeId: string
    date: string
    sortBy: WinnerSortMode
}

export function buildWinnerRecords(allPersons: IPersonConfig[], prizeList: IPrizeConfig[]): WinnerRecordItem[] {
    const officialIds = new Set(prizeList.map(p => String(p.id)))
    const result: WinnerRecordItem[] = []
    for (const person of allPersons) {
        const prizeIds = person.prizeId || []
        for (let i = 0; i < prizeIds.length; i++) {
            const pid = String(prizeIds[i])
            result.push({
                recordKey: `${String(person.id)}::${i}`,
                personId: person.id,
                uid: formatTicketCode(person.uid),
                name: person.name || '',
                department: person.department || '',
                identity: person.identity || '',
                prizeId: pid,
                prizeName: person.prizeName?.[i] || '',
                prizeTime: person.prizeTime?.[i] || '',
                isTemp: !officialIds.has(pid),
            })
        }
    }
    return result
}

export function buildWinnerPrizeOptions(records: WinnerRecordItem[], prizeList: IPrizeConfig[]): WinnerPrizeOption[] {
    const optionMap = new Map<string, { count: number, isTemp: boolean, names: string[] }>()
    for (const p of prizeList) {
        optionMap.set(String(p.id), { count: 0, isTemp: false, names: [p.name] })
    }
    for (const r of records) {
        const entry = optionMap.get(r.prizeId)
        if (entry) {
            entry.count++
            if (r.prizeName) {
                entry.names.push(r.prizeName)
            }
        }
        else {
            optionMap.set(r.prizeId, { count: 1, isTemp: true, names: [r.prizeName || '临时奖'] })
        }
    }

    // 正式奖项按配置顺序在前，临时奖项按名称排后
    const officialOptions: WinnerPrizeOption[] = []
    const tempOptions: WinnerPrizeOption[] = []
    for (const [value, entry] of optionMap) {
        // 取该奖项最近出现过的名称（若改过名，显示最新名称并兼容旧名搜索由记录行承担）
        const name = entry.names[entry.names.length - 1] || '未命名奖项'
        const opt: WinnerPrizeOption = {
            value,
            name,
            count: entry.count,
            isTemp: entry.isTemp,
            label: `${entry.isTemp ? '[临时] ' : ''}${name}（${entry.count}）`,
        }
        if (entry.isTemp) {
            tempOptions.push(opt)
        }
        else {
            officialOptions.push(opt)
        }
    }
    tempOptions.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
    return [...officialOptions, ...tempOptions]
}

export function buildWinnerDates(records: WinnerRecordItem[]): Array<{ value: string, count: number }> {
    const map = new Map<string, number>()
    for (const r of records) {
        const d = (r.prizeTime || '').slice(0, 10)
        if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
            map.set(d, (map.get(d) || 0) + 1)
        }
    }
    return [...map.entries()]
        .sort((a, b) => b[0].localeCompare(a[0]))
        .map(([value, count]) => ({ value, count }))
}

export function filterWinnerRecords(records: WinnerRecordItem[], params: WinnerFilterParams): WinnerRecordItem[] {
    const keyword = (params.keyword || '').trim().toLowerCase()
    const filtered = records.filter((r) => {
        if (params.prizeId && params.prizeId !== 'ALL' && r.prizeId !== params.prizeId) {
            return false
        }
        if (params.date && !(r.prizeTime || '').startsWith(params.date)) {
            return false
        }
        if (keyword) {
            const hay = `${r.uid} ${r.name} ${r.department} ${r.identity} ${r.prizeName}`.toLowerCase()
            if (!hay.includes(keyword)) {
                return false
            }
        }
        return true
    })

    return filtered.sort((a, b) => {
        if (params.sortBy === 'timeAsc') {
            return (a.prizeTime || '').localeCompare(b.prizeTime || '') || a.recordKey.localeCompare(b.recordKey)
        }
        if (params.sortBy === 'codeAsc') {
            return String(a.uid).localeCompare(String(b.uid), 'zh-CN', { numeric: true }) || (a.prizeTime || '').localeCompare(b.prizeTime || '')
        }
        return (b.prizeTime || '').localeCompare(a.prizeTime || '') || b.recordKey.localeCompare(a.recordKey)
    })
}

export function groupWinnerRecordsByPerson(records: WinnerRecordItem[]): WinnerSummaryRow[] {
    const map = new Map<string, WinnerSummaryRow>()
    for (const r of records) {
        const key = String(r.personId)
        let row = map.get(key)
        if (!row) {
            row = {
                personId: r.personId,
                uid: r.uid,
                name: r.name,
                department: r.department,
                records: [],
                latestTime: '',
            }
            map.set(key, row)
        }
        row.records.push(r)
        if ((r.prizeTime || '') > row.latestTime) {
            row.latestTime = r.prizeTime
        }
    }
    return [...map.values()].sort((a, b) => String(a.uid).localeCompare(String(b.uid), 'zh-CN', { numeric: true }))
}

export function exportWinnerRecordsExcel(records: WinnerRecordItem[]) {
    const rows = records.map(r => ({
        券号: r.uid,
        姓名: r.name,
        部门: r.department,
        称号: r.identity,
        中奖奖项: r.prizeName,
        中奖时间: r.prizeTime,
        是否临时奖: r.isTemp ? '是' : '否',
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, '中奖记录')
    XLSX.writeFile(wb, `中奖记录明细-${dayjs().format('YYYYMMDD-HHmmss')}.xlsx`)
}
