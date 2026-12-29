import type { DrawBatchRecord } from '@/store/lotteryRecord'
import type { IPersonConfig, IPrizeConfig } from '@/types/storeType'
import dayjs from 'dayjs'
import localforage from 'localforage'
import { IndexDb } from '@/utils/dexie'

export interface BackupBinaryItem {
    key: string
    fileName: string
    dataUrl: string
}

export interface FullBackupData {
    app: 'log-lottery'
    version: 1
    exportedAt: string
    allPersonList: IPersonConfig[]
    alreadyPersonList: IPersonConfig[]
    prizeConfig: {
        prizeList: IPrizeConfig[]
        currentPrize: IPrizeConfig
        temporaryPrize: IPrizeConfig
    }
    globalConfig: Record<string, any>
    lotteryRecords: DrawBatchRecord[]
    images: BackupBinaryItem[]
    audios: BackupBinaryItem[]
}

function clonePlain<T>(value: T): T {
    return JSON.parse(JSON.stringify(value))
}

function blobToDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(reader.error || new Error('读取文件失败'))
        reader.readAsDataURL(blob)
    })
}

export function dataUrlToBlob(dataUrl: string): Blob {
    const parts = dataUrl.split(',')
    if (parts.length < 2) {
        throw new Error('备份中的文件编码无效')
    }
    const header = parts[0]
    const base64 = parts.slice(1).join(',')
    const match = header.match(/data:([^;]+);base64/)
    const mime = match ? match[1] : 'application/octet-stream'
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i)
    }
    return new Blob([bytes], { type: mime })
}

async function dumpLocalStore(storeName: string): Promise<BackupBinaryItem[]> {
    const store = localforage.createInstance({ name: storeName })
    const keys = await store.keys()
    const items: BackupBinaryItem[] = []
    for (const key of keys) {
        const value = await store.getItem<{ data: Blob | ArrayBuffer, fileName?: string }>(key)
        if (!value || value.data === undefined || value.data === null) {
            continue
        }
        const blob = value.data instanceof Blob ? value.data : new Blob([value.data])
        const dataUrl = await blobToDataUrl(blob)
        items.push({
            key: String(key),
            fileName: value.fileName || key,
            dataUrl,
        })
    }
    return items
}

async function restoreLocalStore(storeName: string, items: BackupBinaryItem[]) {
    const store = localforage.createInstance({ name: storeName })
    await store.clear()
    if (!Array.isArray(items)) {
        return
    }
    for (const item of items) {
        if (!item || !item.key || !item.dataUrl) {
            continue
        }
        const blob = dataUrlToBlob(item.dataUrl)
        await store.setItem(item.key, {
            data: blob,
            fileName: item.fileName || item.key,
        })
    }
}

let backupDb: IndexDb | null = null
function getPersonDb(): IndexDb {
    if (!backupDb) {
        backupDb = new IndexDb('person', ['allPersonList', 'alreadyPersonList'], 1, ['createTime'])
    }
    return backupDb
}

export async function exportFullBackup(source: {
    allPersonList: IPersonConfig[]
    alreadyPersonList: IPersonConfig[]
    prizeConfigState: { prizeList: IPrizeConfig[], currentPrize: IPrizeConfig, temporaryPrize: IPrizeConfig }
    globalConfigState: Record<string, any>
    lotteryRecords: DrawBatchRecord[]
}): Promise<FullBackupData> {
    const [images, audios] = await Promise.all([
        dumpLocalStore('imgStore'),
        dumpLocalStore('audioStore'),
    ])
    return {
        app: 'log-lottery',
        version: 1,
        exportedAt: dayjs().format('YYYY-MM-DD HH:mm:ss'),
        allPersonList: clonePlain(source.allPersonList),
        alreadyPersonList: clonePlain(source.alreadyPersonList),
        prizeConfig: clonePlain(source.prizeConfigState),
        globalConfig: clonePlain(source.globalConfigState),
        lotteryRecords: clonePlain(source.lotteryRecords),
        images,
        audios,
    }
}

export function downloadBackupJson(backup: FullBackupData) {
    const json = JSON.stringify(backup)
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `lottery-backup-${dayjs().format('YYYYMMDD-HHmmss')}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export function validateFullBackup(data: any): { valid: boolean, message: string } {
    if (!data || typeof data !== 'object') {
        return { valid: false, message: '备份文件内容不是有效的 JSON 对象' }
    }
    if (!Array.isArray(data.allPersonList) || !data.prizeConfig || !data.globalConfig) {
        return { valid: false, message: '备份文件缺少人员或奖项配置数据，不是有效的完整备份' }
    }
    return { valid: true, message: '' }
}

export async function restoreFullBackup(data: FullBackupData): Promise<void> {
    const check = validateFullBackup(data)
    if (!check.valid) {
        throw new Error(check.message)
    }

    const db = getPersonDb() as any
    const allTable = db.dbStore.table('allPersonList')
    const detailTable = db.dbStore.table('alreadyPersonList')

    const allPersons = clonePlain(data.allPersonList)
    const alreadyList = Array.isArray(data.alreadyPersonList)
        ? clonePlain(data.alreadyPersonList)
        : allPersons.filter(p => p.isWin).map(p => clonePlain(p))

    await allTable.clear()
    if (allPersons.length) {
        await allTable.bulkPut(allPersons)
    }
    await detailTable.clear()
    if (alreadyList.length) {
        await detailTable.bulkPut(alreadyList)
    }

    await Promise.all([
        restoreLocalStore('imgStore', data.images || []),
        restoreLocalStore('audioStore', data.audios || []),
    ])

    localStorage.setItem('globalConfig', JSON.stringify({
        globalConfig: clonePlain(data.globalConfig),
    }))
    localStorage.setItem('prizeConfig', JSON.stringify({
        prizeConfig: clonePlain(data.prizeConfig),
    }))
    localStorage.setItem('lotteryRecord', JSON.stringify({
        records: Array.isArray(data.lotteryRecords) ? clonePlain(data.lotteryRecords) : [],
    }))
}
