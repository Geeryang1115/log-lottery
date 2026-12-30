import type { IPrizeConfig } from '@/types/storeType'
import localforage from 'localforage'
import { cloneDeep } from 'lodash-es'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import { useToast } from 'vue-toast-notification'
import { buildSegmentsForBatch } from '@/hooks/useTemporaryLottery'
import i18n from '@/locales/i18n'
import useStore from '@/store'
import { sunshinePrizeImage } from '@/store/data'
import { applyPrizeBatchSize, getPrizeBatchSize } from '@/utils/prizeBatch'
import { isTicketExcluded } from '@/utils/ticketExclude'

export function usePrizeConfig() {
    const toast = useToast()
    const imageDbStore = localforage.createInstance({
        name: 'imgStore',
    })
    const prizeConfig = useStore().prizeConfig
    const globalConfig = useStore().globalConfig
    const personConfig = useStore().personConfig
    const { getPrizeConfig: localPrizeList, getCurrentPrize: currentPrize } = storeToRefs(prizeConfig)

    const { getImageList: localImageList } = storeToRefs(globalConfig)
    const imgList = ref<any[]>([])

    const prizeList = ref(cloneDeep(localPrizeList.value))
    const unwonCount = computed(() => {
        const { excludeCodes, excludeDigits } = personConfig.excludeRules || { excludeCodes: [], excludeDigits: [] }
        return personConfig.getAllPersonList.filter(p => !p.isWin && !isTicketExcluded(p.uid, excludeCodes, excludeDigits)).length
    })

    function changeBatchSize(item: IPrizeConfig, size: number) {
        applyPrizeBatchSize(item, size)
    }

    function changePrizeStatus(item: IPrizeConfig) {
        item.isUsed ? item.isUsedCount = 0 : item.isUsedCount = item.count
        item.isUsed = !item.isUsed
        applyPrizeBatchSize(item, getPrizeBatchSize(item))
    }

    function changePrizePerson(item: IPrizeConfig) {
        if (prizeList.value.some(p => p.id === item.id)) {
            item.isUsedCount = item.isUsed ? item.count : Math.min(item.isUsedCount, item.count)
            item.isUsed = item.isUsedCount >= item.count && item.count > 0
            applyPrizeBatchSize(item, getPrizeBatchSize(item))
        }
    }

    async function getImageDbStore() {
        const keys = await imageDbStore.keys()
        if (keys.length > 0) {
            imageDbStore.iterate((value, key) => {
                imgList.value.push({
                    key,
                    value,
                })
            })
        }
    }

    function delItem(item: IPrizeConfig) {
        prizeList.value = prizeList.value.filter(p => p.id !== item.id)
        toast.success(i18n.global.t('error.deleteSuccess'))
    }
    function addUniversalPrize() {
        const baseName = '阳光普照奖'
        let name = baseName
        let seq = 2
        while (prizeList.value.some(p => p.name === name)) {
            name = `${baseName}${seq++}`
        }
        const maxSort = prizeList.value.reduce((m, p) => Math.max(m, Number(p.sort) || 0), 0)
        const count = Math.max(1, unwonCount.value)
        prizeList.value.push({
            id: `sunshine-${Date.now()}`,
            name,
            sort: maxSort + 1,
            isAll: false,
            isUniversal: true,
            count,
            isUsedCount: 0,
            picture: { ...sunshinePrizeImage },
            separateCount: {
                enable: true,
                countList: buildSegmentsForBatch(count, count),
            },
            desc: '阳光普照奖（默认未中奖者全员，人数可调）',
            isShow: true,
            isUsed: false,
            frequency: 1,
        })
        toast.success('已添加阳光普照奖，排在奖项列表最后抽取，可修改抽奖人数')
    }
    function addPrize() {
        const defaultPrizeCOnfig: IPrizeConfig = {
            id: new Date().getTime().toString(),
            name: i18n.global.t('data.prizeName'),
            sort: 0,
            isAll: false,
            count: 1,
            isUsedCount: 0,
            picture: {
                id: '',
                name: '',
                url: '',
            },
            separateCount: {
                enable: false,
                countList: [],
            },
            desc: '',
            isUsed: false,
            isShow: true,
            frequency: 1,
        }
        prizeList.value.push(defaultPrizeCOnfig)
        toast.success(i18n.global.t('error.success'))
    }
    function resetDefault() {
        prizeConfig.resetDefault()
        prizeList.value = cloneDeep(localPrizeList.value)
        toast.success(i18n.global.t('error.success'))
    }
    async function delAll() {
        prizeList.value = []
        toast.success(i18n.global.t('error.success'))
    }
    onMounted(() => {
        if (!localImageList.value.some(img => img.id === sunshinePrizeImage.id || img.name === sunshinePrizeImage.name)) {
            globalConfig.addImage({ ...sunshinePrizeImage })
        }
        getImageDbStore()
    })
    watch(() => prizeList.value, (val: IPrizeConfig[]) => {
        prizeConfig.setPrizeConfig(val)
    }, { deep: true })

    return {
        addPrize,
        addUniversalPrize,
        resetDefault,
        delAll,
        delItem,
        prizeList,
        currentPrize,
        unwonCount,
        changeBatchSize,
        changePrizePerson,
        changePrizeStatus,
        localImageList,
    }
}
