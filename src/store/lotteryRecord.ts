import dayjs from 'dayjs'
import { defineStore } from 'pinia'
import { v4 as uuidv4 } from 'uuid'

export interface DrawBatchWinner {
    personId: number | string
    name: string
    uid: string
}

export interface DrawBatchRecord {
    id: string
    prizeId: number | string
    prizeName: string
    time: string
    isTemporary: boolean
    winners: DrawBatchWinner[]
    revoked: boolean
}

const MAX_RECORDS = 500

export const useLotteryRecordStore = defineStore('lotteryRecord', {
    state: () => ({
        records: [] as DrawBatchRecord[],
    }),
    getters: {
        activeRecords(state): DrawBatchRecord[] {
            return state.records.filter(item => !item.revoked)
        },
        lastActiveRecord(state): DrawBatchRecord | null {
            return state.records.find(item => !item.revoked) || null
        },
    },
    actions: {
        addBatch(batch: { prizeId: number | string, prizeName: string, isTemporary: boolean, winners: DrawBatchWinner[] }) {
            if (!batch.winners.length) {
                return
            }
            this.records.unshift({
                id: uuidv4(),
                prizeId: batch.prizeId,
                prizeName: batch.prizeName,
                isTemporary: batch.isTemporary,
                winners: batch.winners,
                time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
                revoked: false,
            })
            if (this.records.length > MAX_RECORDS) {
                this.records.splice(MAX_RECORDS)
            }
        },
        markRevoked(recordId: string) {
            const target = this.records.find(item => item.id === recordId)
            if (target) {
                target.revoked = true
            }
        },
        clearRecords() {
            this.records = []
        },
    },
    persist: {
        enabled: true,
        strategies: [
            {
                storage: localStorage,
                key: 'lotteryRecord',
            },
        ],
    },
})
