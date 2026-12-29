import type { IPrizeConfig } from '@/types/storeType'
import { storeToRefs } from 'pinia'
import { onMounted, ref } from 'vue'
import { useTemporaryLottery } from '@/hooks/useTemporaryLottery'
import useStore from '@/store'

export function usePrizeList() {
    const prizeConfig = useStore().prizeConfig
    const globalConfig = useStore().globalConfig
    const system = useStore().system
    const { openTempDialog, closeTempPrizeOnStage } = useTemporaryLottery()
    const {
        getPrizeConfig: localPrizeList,
        getCurrentPrize: currentPrize,
        getTemporaryPrize: temporaryPrize,
    } = storeToRefs(prizeConfig)
    const {
        getIsShowPrizeList: isShowPrizeList,
        getImageList: localImageList,
    } = storeToRefs(globalConfig)
    const { getIsMobile: isMobile } = storeToRefs(system)

    const prizeShow = ref(structuredClone(isShowPrizeList.value))

    function addTemporaryPrize() {
        openTempDialog()
    }

    function deleteTemporaryPrize() {
        closeTempPrizeOnStage()
    }

    onMounted(() => {
        // 修复原版刷新后临时奖显示与实际 currentPrize 不一致、引用分离的问题
        if (temporaryPrize.value && temporaryPrize.value.isShow) {
            prizeConfig.setCurrentPrize(prizeConfig.prizeConfig.temporaryPrize)
            return
        }
        const list = localPrizeList.value
        const linked = list.find(item => String(item.id) === String(currentPrize.value?.id) && !item.isUsed)
        const target = linked || list.find(item => item.isUsedCount < item.count && !item.isUsed) || list[0]
        if (target) {
            prizeConfig.setCurrentPrize(target)
        }
    })

    return {
        temporaryPrize,
        currentPrize,
        localImageList,
        addTemporaryPrize,
        deleteTemporaryPrize,
        prizeShow,
        localPrizeList,
        isMobile,
    }
}
