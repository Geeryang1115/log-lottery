import type { WinnerRecordItem, WinnerSortMode } from '@/utils/winnerQuery'
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useToast } from 'vue-toast-notification'
import useStore from '@/store'
import { revokePersonPrize } from '@/utils/lotteryUndo'
import {
    buildWinnerDates,
    buildWinnerPrizeOptions,
    buildWinnerRecords,
    exportWinnerRecordsExcel,
    filterWinnerRecords,
    groupWinnerRecordsByPerson,
} from '@/utils/winnerQuery'

export function useViewModel() {
    const store = useStore()
    const personConfig = store.personConfig
    const prizeConfig = store.prizeConfig
    const { getAllPersonList: allPersonList } = storeToRefs(personConfig)
    const { getPrizeConfig: prizeList } = storeToRefs(prizeConfig)
    const toast = useToast()

    const keyword = ref('')
    const selectedPrizeId = ref('ALL')
    const selectedDate = ref('')
    const sortBy = ref<WinnerSortMode>('timeDesc')
    const viewMode = ref<'record' | 'person'>('record')
    const pageSize = ref(50)
    const currentPage = ref(1)
    const pageSizes = [20, 50, 100, 200]

    const allRecords = computed(() => buildWinnerRecords(allPersonList.value, prizeList.value))
    const prizeOptions = computed(() => buildWinnerPrizeOptions(allRecords.value, prizeList.value))
    const dateOptions = computed(() => buildWinnerDates(allRecords.value))

    const filteredRecords = computed(() => filterWinnerRecords(allRecords.value, {
        keyword: keyword.value,
        prizeId: selectedPrizeId.value,
        date: selectedDate.value,
        sortBy: sortBy.value,
    }))

    const totalCount = computed(() => filteredRecords.value.length)
    const uniqueWinnerCount = computed(() => new Set(filteredRecords.value.map(r => String(r.personId))).size)
    const totalPages = computed(() => Math.max(1, Math.ceil(totalCount.value / pageSize.value)))
    const safeCurrentPage = computed(() => Math.min(Math.max(1, currentPage.value), totalPages.value))
    const pageRangeStart = computed(() => totalCount.value === 0 ? 0 : (safeCurrentPage.value - 1) * pageSize.value + 1)
    const pageRangeEnd = computed(() => Math.min(totalCount.value, safeCurrentPage.value * pageSize.value))

    const pagedRecords = computed(() => {
        const start = (safeCurrentPage.value - 1) * pageSize.value
        return filteredRecords.value.slice(start, start + pageSize.value)
    })

    const pagedSummaryRows = computed(() => {
        const allGroups = groupWinnerRecordsByPerson(filteredRecords.value)
        const start = (safeCurrentPage.value - 1) * pageSize.value
        return allGroups.slice(start, start + pageSize.value)
    })

    const hasActiveFilter = computed(() => {
        return Boolean(keyword.value.trim() || selectedPrizeId.value !== 'ALL' || selectedDate.value || sortBy.value !== 'timeDesc')
    })

    watch([keyword, selectedPrizeId, selectedDate, sortBy, viewMode, pageSize], () => {
        currentPage.value = 1
    })

    function resetFilters() {
        keyword.value = ''
        selectedPrizeId.value = 'ALL'
        selectedDate.value = ''
        sortBy.value = 'timeDesc'
        currentPage.value = 1
    }

    function goPage(target: number) {
        currentPage.value = Math.min(totalPages.value, Math.max(1, target))
    }

    // 单条中奖记录撤销（精确按 personId + prizeId）
    const revokeDialogRef = ref<HTMLDialogElement>()
    const revokeTarget = ref<WinnerRecordItem | null>(null)
    const revoking = ref(false)

    function requestRevokeRecord(record: WinnerRecordItem) {
        revokeTarget.value = record
        revokeDialogRef.value?.showModal()
    }

    function requestRevokeLatestForPerson(personId: number | string) {
        const recordsOfPerson = filteredRecords.value
            .filter(r => String(r.personId) === String(personId))
            .sort((a, b) => (b.prizeTime || '').localeCompare(a.prizeTime || ''))
        if (recordsOfPerson.length > 0) {
            requestRevokeRecord(recordsOfPerson[0])
        }
    }

    async function confirmRevokeRecord() {
        const target = revokeTarget.value
        if (!target || revoking.value) {
            return
        }
        revoking.value = true
        try {
            const count = await revokePersonPrize(target.personId, personConfig, prizeConfig, target.prizeId)
            revokeDialogRef.value?.close()
            toast.open({
                message: count > 0 ? `已撤销券号 ${target.uid} 的「${target.prizeName}」，对应券号已退回可抽池` : '该记录已不存在，无需重复撤销',
                type: count > 0 ? 'success' : 'warning',
                position: 'top-right',
                duration: 3500,
            })
        }
        finally {
            revoking.value = false
        }
    }

    function exportFiltered() {
        if (!filteredRecords.value.length) {
            toast.open({ message: '当前筛选条件下没有可导出的中奖记录', type: 'warning', position: 'top-right' })
            return
        }
        exportWinnerRecordsExcel(filteredRecords.value)
        toast.open({ message: `已导出当前筛选的 ${filteredRecords.value.length} 条中奖记录`, type: 'success', position: 'top-right' })
    }

    return {
        keyword,
        selectedPrizeId,
        selectedDate,
        sortBy,
        viewMode,
        pageSize,
        pageSizes,
        currentPage,
        safeCurrentPage,
        totalPages,
        totalCount,
        uniqueWinnerCount,
        pageRangeStart,
        pageRangeEnd,
        prizeOptions,
        dateOptions,
        allRecords,
        pagedRecords,
        pagedSummaryRows,
        hasActiveFilter,
        resetFilters,
        goPage,
        revokeDialogRef,
        revokeTarget,
        revoking,
        requestRevokeRecord,
        requestRevokeLatestForPerson,
        confirmRevokeRecord,
        exportFiltered,
    }
}
