import type { IPrizeConfig } from '@/types/storeType'
import localforage from 'localforage'
import { cloneDeep } from 'lodash-es'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import { useToast } from 'vue-toast-notification'
import i18n from '@/locales/i18n'
import useStore from '@/store'
import { applyPrizeBatchSize, getPrizeBatchSize } from '@/utils/prizeBatch'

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
    const unwonCount = computed(() => personConfig.getAllPersonList.filter(p => !p.isWin).length)

    function changeBatchSize(item: IPrizeConfig, size: number) {
        if (item.isUniversal) {
            return
        }
        applyPrizeBatchSize(item, size)
    }

    function changePrizeStatus(item: IPrizeConfig) {
        item.isUsed ? item.isUsedCount = 0 : item.isUsedCount = item.count
        item.isUsed = !item.isUsed
        if (!item.isUniversal) {
            applyPrizeBatchSize(item, getPrizeBatchSize(item))
        }
    }

    function changePrizePerson(item: IPrizeConfig) {
        if (prizeList.value.some(p => p.id === item.id)) {
            item.isUsedCount = item.isUsed ? item.count : Math.min(item.isUsedCount, item.count)
            item.isUsed = item.isUsedCount >= item.count && item.count > 0
            if (!item.isUniversal) {
                applyPrizeBatchSize(item, getPrizeBatchSize(item))
            }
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
        prizeList.value.push({
            id: `sunshine-${Date.now()}`,
            name,
            sort: maxSort + 1,
            isAll: false,
            isUniversal: true,
            count: Math.max(1, unwonCount.value),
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
            desc: '剩余未中奖券号全部中奖',
            isShow: true,
            isUsed: false,
            frequency: 1,
        })
        toast.success('已添加阳光普照奖，排在奖项列表最后抽取')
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
