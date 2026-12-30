import type { IPrizeConfig, Separate } from '@/types/storeType'
import { computed, ref } from 'vue'
import { v4 as uuidv4 } from 'uuid'
import useStore from '@/store'
import { isTicketExcluded } from '@/utils/ticketExclude'

function createBlankDraft(): IPrizeConfig {
    return {
        id: '',
        name: '',
        sort: 999,
        isAll: false,
        count: 5,
        isUsedCount: 0,
        picture: {
            id: '-1',
            name: '',
            url: '',
        },
        separateCount: {
            enable: true,
            countList: [],
        },
        desc: '',
        isShow: false,
        isUsed: false,
        frequency: 1,
    }
}

// 模块级单例草稿状态，保证多个按钮入口与全局弹窗共享同一份草稿
const isTempDialogOpen = ref(false)
const tempDraft = ref<IPrizeConfig>(createBlankDraft())
const batchSize = ref(1)
const batchSizeTouched = ref(false)
const isEditingExisting = ref(false)
const errorMessage = ref('')

export function buildSegmentsForBatch(totalCount: number, batchSizeValue: number, usedCount = 0): Separate[] {
    const total = Math.max(0, Math.floor(totalCount))
    const batch = Math.max(1, Math.floor(batchSizeValue))
    if (total <= 0) {
        return []
    }
    const segments: Separate[] = []
    for (let remain = total; remain > 0; remain -= batch) {
        segments.push({
            id: String(segments.length),
            count: Math.min(batch, remain),
            isUsedCount: 0,
        })
    }
    let remainUsed = Math.min(total, Math.max(0, usedCount))
    for (const seg of segments) {
        const fill = Math.min(seg.count, remainUsed)
        seg.isUsedCount = fill
        remainUsed -= fill
    }
    return segments
}

export function getFirstUnusedOfficialPrize(prizeList: IPrizeConfig[]): IPrizeConfig | null {
    return prizeList.find(p => p.isUsedCount < p.count && !p.isUsed) || prizeList[0] || null
}

export function useTemporaryLottery() {
    const { prizeConfig, personConfig } = useStore()

    function getTempEligiblePool(draft: { id: number | string, isAll: boolean }): number {
        const all = personConfig.getAllPersonList
        const { excludeCodes, excludeDigits } = personConfig.excludeRules || { excludeCodes: [], excludeDigits: [] }
        if (draft.isAll) {
            return all.filter(p => !(p.prizeId || []).some(id => String(id) === String(draft.id)) && !isTicketExcluded(p.uid, excludeCodes, excludeDigits)).length
        }
        return all.filter(p => !p.isWin && !isTicketExcluded(p.uid, excludeCodes, excludeDigits)).length
    }

    function openTempDialog() {
        errorMessage.value = ''
        const storeTemp = prizeConfig.getTemporaryPrize
        if (storeTemp && storeTemp.isShow) {
            tempDraft.value = JSON.parse(JSON.stringify(storeTemp))
            isEditingExisting.value = true
        }
        else {
            const fresh = createBlankDraft()
            fresh.id = uuidv4()
            tempDraft.value = fresh
            isEditingExisting.value = false
        }
        const segs = tempDraft.value.separateCount?.countList || []
        batchSize.value = segs.length ? segs[0].count : tempDraft.value.count
        batchSizeTouched.value = isEditingExisting.value
        isTempDialogOpen.value = true
    }

    function closeTempDialog() {
        isTempDialogOpen.value = false
        errorMessage.value = ''
    }

    function submitTempDialog(): boolean {
        errorMessage.value = ''
        const draft = JSON.parse(JSON.stringify(tempDraft.value)) as IPrizeConfig
        draft.name = (draft.name || '').trim()
        draft.count = Math.floor(Number(draft.count))
        draft.isUsedCount = Number(draft.isUsedCount) || 0

        if (!draft.name) {
            errorMessage.value = '请填写临时奖项名称（如：加抽幸运奖、嘉宾红包奖）'
            return false
        }
        if (!Number.isInteger(draft.count) || draft.count < 1) {
            errorMessage.value = '抽奖人数必须是大于 0 的整数'
            return false
        }
        if (draft.count < draft.isUsedCount) {
            errorMessage.value = `抽奖人数不能小于该临时奖已抽人次（已抽 ${draft.isUsedCount} 人）`
            return false
        }
        if (!draft.id) {
            draft.id = uuidv4()
        }

        const remainingNeeded = draft.count - draft.isUsedCount
        const eligiblePool = getTempEligiblePool(draft)
        if (remainingNeeded > eligiblePool) {
            errorMessage.value = `可抽券号不足：该临时奖还需抽 ${remainingNeeded} 人，但按当前「可重复」设置仅剩 ${eligiblePool} 个券号可参与`
            return false
        }

        const b = Math.max(1, Math.floor(Number(batchSize.value) || 1))
        const oldSegs = draft.separateCount?.countList || []
        const segSumOld = oldSegs.reduce((s, x) => s + x.count, 0)
        if (oldSegs.length > 0 && segSumOld === draft.count && oldSegs[0].count === b) {
            draft.separateCount = { enable: true, countList: oldSegs }
        }
        else {
            draft.separateCount = {
                enable: true,
                countList: buildSegmentsForBatch(draft.count, b, draft.isUsedCount),
            }
        }

        draft.isUsed = draft.isUsedCount >= draft.count
        draft.isShow = true
        draft.desc = draft.desc || draft.name

        const committed = reactiveClone(draft)
        prizeConfig.prizeConfig.temporaryPrize = committed
        prizeConfig.setCurrentPrize(committed)
        isTempDialogOpen.value = false
        return true
    }

    function closeTempPrizeOnStage() {
        prizeConfig.prizeConfig.temporaryPrize.isShow = false
        const next = getFirstUnusedOfficialPrize(prizeConfig.getPrizeConfig)
        if (next) {
            prizeConfig.setCurrentPrize(next)
        }
    }

    const currentTemp = computed(() => prizeConfig.getTemporaryPrize)

    return {
        isTempDialogOpen,
        tempDraft,
        batchSize,
        batchSizeTouched,
        isEditingExisting,
        errorMessage,
        currentTemp,
        openTempDialog,
        closeTempDialog,
        submitTempDialog,
        closeTempPrizeOnStage,
        getTempEligiblePool,
    }
}

function reactiveClone<T>(value: T): T {
    return JSON.parse(JSON.stringify(value))
}
