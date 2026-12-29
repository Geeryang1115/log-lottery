import { ref } from 'vue'
import { useLotteryRecordStore } from '@/store/lotteryRecord'
import { useStatsOverlay } from '@/hooks/useStatsOverlay'

const isMakeupOpen = ref(false)
const makeupRecordId = ref<string | null>(null)
const pendingMakeup = ref<{ prizeId: number | string, count: number, ts: number } | null>(null)

export function useMakeupDraw() {
    const recordStore = useLotteryRecordStore()
    const { closeStats } = useStatsOverlay()

    function openMakeupDialog(recordId?: string) {
        makeupRecordId.value = recordId || recordStore.lastActiveRecord?.id || null
        // 避免多层全屏弹窗叠加与键盘守卫互相拦截，打开补抽时先收起统计大屏
        closeStats()
        isMakeupOpen.value = true
    }

    function closeMakeupDialog() {
        isMakeupOpen.value = false
    }

    function triggerStageMakeup(prizeId: number | string, count: number) {
        pendingMakeup.value = { prizeId, count, ts: Date.now() }
        closeMakeupDialog()
        closeStats()
    }

    function consumeMakeup() {
        const req = pendingMakeup.value
        pendingMakeup.value = null
        return req
    }

    return {
        isMakeupOpen,
        makeupRecordId,
        pendingMakeup,
        openMakeupDialog,
        closeMakeupDialog,
        triggerStageMakeup,
        consumeMakeup,
    }
}
