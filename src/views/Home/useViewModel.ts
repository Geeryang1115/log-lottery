import type { Material, Object3D } from 'three'
import type { TargetType } from './type'
import type { WinnerSafeInsets } from '@/hooks/useElement'
import type { IPersonConfig, IPrizeConfig } from '@/types/storeType'
import * as TWEEN from '@tweenjs/tween.js'
import { storeToRefs } from 'pinia'
import { PerspectiveCamera, Scene } from 'three'
import { CSS3DObject, CSS3DRenderer } from 'three-css3d'
import { TrackballControls } from 'three/examples/jsm/controls/TrackballControls.js'
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { v4 as uuidv4 } from 'uuid'
import { useToast } from 'vue-toast-notification'
import dongSound from '@/assets/audio/end.mp3'
import enterAudio from '@/assets/audio/enter.wav'
import worldCupAudio from '@/assets/audio/worldcup.mp3'
import { CONFETTI_FIRE_MAX_COUNT, SINGLE_TIME_MAX_PERSON_COUNT } from '@/constant/config'
import { useElementPosition, useElementStyle } from '@/hooks/useElement'
import i18n from '@/locales/i18n'
import useStore from '@/store'
import { defaultPersonList } from '@/store/data'
import { useLotteryRecordStore } from '@/store/lotteryRecord'
import { selectCard } from '@/utils'
import { IndexDb } from '@/utils/dexie'
import { rgba } from '@/utils/color'
import { getPrizeBatchTarget, resolveUniversalBatch } from '@/utils/prizeBatch'
import { formatTicketCode, getTicketEasterEgg } from '@/utils/ticketAlias'
import { LotteryStatus } from './type'
import { confettiFire, createSphereVertices, createTableVertices, getRandomElements, initTableData } from './utils'

const maxAudioLimit = 10
export function useViewModel() {
    const toast = useToast()
    // store里面存储的值
    const { personConfig, globalConfig, prizeConfig } = useStore()
    const {
        getAllPersonList: allPersonList,
        getNotPersonList: notPersonList,
        getNotThisPrizePersonList: notThisPrizePersonList,
    } = storeToRefs(personConfig)
    const { getCurrentPrize: currentPrize } = storeToRefs(prizeConfig)
    const {
        getCardColor: cardColor,
        getPatterColor: patternColor,
        getPatternList: patternList,
        getTextColor: textColor,
        getLuckyColor: luckyColor,
        getCardSize: cardSize,
        getTextSize: textSize,
        getRowCount: rowCount,
        getIsShowAvatar: isShowAvatar,
        getTitleFont: titleFont,
        getTitleFontSyncGlobal: titleFontSyncGlobal,
        getDefiniteTime: definiteTime,
        getWinMusic: isPlayWinMusic,
        getTicketMode: ticketMode,
        getFunEasterEgg: funEasterEgg,
        getIsShowAdjustPanel: isShowAdjustPanel,
    } = storeToRefs(globalConfig)
    // three初始值
    const ballRotationY = ref(0)
    const containerRef = ref<HTMLElement>()
    const canOperate = ref(true)
    const cameraZ = ref(3000)
    const scene = ref()
    const camera = ref()
    const renderer = ref()
    const controls = ref()
    const objects = ref<any[]>([])
    const targets: TargetType = {
        grid: [],
        helix: [],
        table: [],
        sphere: [],
    }
    // 页面数据初始值
    const currentStatus = ref<LotteryStatus>(LotteryStatus.init) // 0为初始状态， 1为抽奖准备状态，2为抽奖中状态，3为抽奖结束状态
    const tableData = ref<any[]>([])
    const cardPersons = ref<IPersonConfig[]>([])
    const luckyTargets = ref<any[]>([])
    const luckyCardList = ref<number[]>([])
    const luckyCount = ref(10)
    const personPool = ref<IPersonConfig[]>([])
    const intervalTimer = ref<any>(null)
    const isInitialDone = ref<boolean>(false)
    const animationFrameId = ref<any>(null)
    const playingAudios = ref<HTMLAudioElement[]>([])
    const isRolling = ref(false)
    const luckyEggs = ref<Array<{ code: string, label: string, text: string }>>([])
    const originalBatchCount = ref(0)
    const markedUnclaimedIds = ref<Array<number | string>>([])
    const eggCardIndexMap = new Map<number, string>()
    const lotteryRecordStore = useLotteryRecordStore()

    // 抽奖音乐相关
    const lotteryMusic = ref<HTMLAudioElement | null>(null)

    function initThreeJs() {
        const felidView = 40
        const width = window.innerWidth
        const height = window.innerHeight
        const aspect = width / height
        const nearPlane = 1
        const farPlane = 10000
        const WebGLoutput = containerRef.value

        scene.value = new Scene()
        camera.value = new PerspectiveCamera(felidView, aspect, nearPlane, farPlane)
        camera.value.position.z = cameraZ.value
        renderer.value = new CSS3DRenderer()
        renderer.value.setSize(width, height)
        renderer.value.domElement.style.position = 'absolute'
        // 全屏居中，保证投影中心与视口中心重合
        renderer.value.domElement.style.paddingTop = '0px'
        renderer.value.domElement.style.top = '50%'
        renderer.value.domElement.style.left = '50%'
        renderer.value.domElement.style.transform = 'translate(-50%, -50%)'
        WebGLoutput!.appendChild(renderer.value.domElement)

        controls.value = new TrackballControls(camera.value, renderer.value.domElement)
        controls.value.rotateSpeed = 1
        controls.value.staticMoving = true
        controls.value.minDistance = 500
        controls.value.maxDistance = 6000
        controls.value.addEventListener('change', render)

        const tableLen = tableData.value.length
        for (let i = 0; i < tableLen; i++) {
            let element = document.createElement('div')
            element.className = 'element-card'

            const number = document.createElement('div')
            number.className = 'card-id'
            number.textContent = tableData.value[i].uid
            if (isShowAvatar.value)
                number.style.display = 'none'
            element.appendChild(number)

            const symbol = document.createElement('div')
            symbol.className = 'card-name'
            symbol.textContent = tableData.value[i].name
            if (isShowAvatar.value)
                symbol.className = 'card-name card-avatar-name'
            element.appendChild(symbol)

            const detail = document.createElement('div')
            detail.className = 'card-detail'
            detail.innerHTML = `${tableData.value[i].department}<br/>${tableData.value[i].identity}`
            if (isShowAvatar.value)
                detail.style.display = 'none'
            element.appendChild(detail)

            if (isShowAvatar.value) {
                const avatar = document.createElement('img')
                avatar.className = 'card-avatar'
                avatar.src = tableData.value[i].avatar
                avatar.alt = 'avatar'
                avatar.style.width = '140px'
                avatar.style.height = '140px'
                element.appendChild(avatar)
            }
            else {
                const avatarEmpty = document.createElement('div')
                avatarEmpty.style.display = 'none'
                element.appendChild(avatarEmpty)
            }

            element = useElementStyle({
                element,
                person: tableData.value[i],
                index: i,
                patternList: patternList.value,
                patternColor: patternColor.value,
                cardColor: cardColor.value,
                cardSize: cardSize.value,
                scale: 1,
                textSize: textSize.value,
                mod: 'default',
                ticketMode: ticketMode.value,
            },
            )
            const object = new CSS3DObject(element)
            object.position.x = Math.random() * 4000 - 2000
            object.position.y = Math.random() * 4000 - 2000
            object.position.z = Math.random() * 4000 - 2000
            scene.value.add(object)

            objects.value.push(object)
        }
        // 创建横铺的界面
        const tableVertices = createTableVertices({ tableData: tableData.value, rowCount: rowCount.value, cardSize: cardSize.value })
        targets.table = tableVertices
        // 创建球体
        const sphereVertices = createSphereVertices({ objectsLength: objects.value.length })
        targets.sphere = sphereVertices
        window.addEventListener('resize', onWindowResize, false)
        setupStageOverlayObserver()
        transform(targets.table, 1000)
        render()
    }

    function getStageSafeInsets(): WinnerSafeInsets {
        const width = window.innerWidth
        const height = window.innerHeight
        const stageRoot = (containerRef.value?.closest('.home-stage') as HTMLElement | null) || document.body

        const fallbackTop = isShowAdjustPanel.value
            ? Math.max(420, Math.round(height * 0.42))
            : Math.max(230, Math.round(height * 0.24))
        let top = fallbackTop
        const banner = stageRoot.querySelector('.reveal-banner') as HTMLElement | null
        if (banner) {
            const rect = banner.getBoundingClientRect()
            if (rect.height > 0) {
                top = Math.ceil(rect.bottom) + 20
            }
        }

        let bottom = 170
        const menuEl = (containerRef.value?.querySelector('.stage-menu') as HTMLElement | null)
            || (stageRoot.querySelector('.stage-menu') as HTMLElement | null)
        if (menuEl) {
            const rect = menuEl.getBoundingClientRect()
            if (rect.height > 0) {
                bottom = Math.min(Math.round(height * 0.45), Math.max(110, Math.ceil(height - rect.top) + 22))
            }
        }

        let left = 24
        const prizeListEl = stageRoot.querySelector('[data-stage-prize-list]') as HTMLElement | null
        if (prizeListEl) {
            const rect = prizeListEl.getBoundingClientRect()
            if (rect.width > 0 && rect.right < width * 0.35) {
                left = Math.ceil(rect.right) + 16
            }
        }

        return { top, bottom, left, right: 24 }
    }

    function relayoutLuckyCards() {
        if (currentStatus.value !== LotteryStatus.end || !scene.value || !objects.value.length) {
            return
        }
        if (!luckyTargets.value.length || !luckyCardList.value.length) {
            return
        }
        const windowSize = { width: window.innerWidth, height: window.innerHeight }
        const safeInsets = getStageSafeInsets()
        luckyCardList.value.forEach((cardIndex, order) => {
            const obj = objects.value[cardIndex]
            const person = luckyTargets.value[order]
            if (!obj || !person || !obj.element) {
                return
            }
            const { xTable, yTable, scale } = useElementPosition(
                obj,
                rowCount.value,
                luckyTargets.value.length,
                { width: cardSize.value.width, height: cardSize.value.height },
                windowSize,
                order,
                safeInsets,
            )
            obj.position.set(xTable, yTable, 1000)
            obj.rotation.set(0, 0, 0)
            obj.element = useElementStyle({
                element: obj.element,
                person,
                index: cardIndex,
                patternList: patternList.value,
                patternColor: patternColor.value,
                cardColor: luckyColor.value,
                cardSize: { width: cardSize.value.width, height: cardSize.value.height },
                scale,
                textSize: textSize.value,
                mod: 'lucky',
                ticketMode: ticketMode.value,
                eggLabel: eggCardIndexMap.get(cardIndex) || '',
            })
        })
        render()
    }

    let stageOverlayObserver: ResizeObserver | null = null
    let relayoutRafId: number | null = null
    let relayoutTimer: ReturnType<typeof setTimeout> | null = null

    function scheduleRelayoutLuckyCards() {
        if (relayoutRafId !== null) {
            cancelAnimationFrame(relayoutRafId)
        }
        relayoutRafId = requestAnimationFrame(() => {
            relayoutRafId = null
            relayoutLuckyCards()
        })
    }

    function setupStageOverlayObserver() {
        if (typeof ResizeObserver === 'undefined') {
            return
        }
        stageOverlayObserver?.disconnect()
        stageOverlayObserver = new ResizeObserver(() => scheduleRelayoutLuckyCards())
        nextTick(() => {
            const stageRoot = containerRef.value?.closest('.home-stage') as HTMLElement | null
            if (!stageRoot || !stageOverlayObserver) {
                return
            }
            stageRoot.querySelectorAll('[data-stage-top-overlay], .stage-menu, [data-stage-prize-list]').forEach(el => stageOverlayObserver!.observe(el))
        })
        watch(currentStatus, (status) => {
            if (status !== LotteryStatus.end) {
                return
            }
            nextTick(() => {
                const stageRoot = containerRef.value?.closest('.home-stage') as HTMLElement | null
                const banner = stageRoot?.querySelector('.reveal-banner')
                if (stageOverlayObserver && banner) {
                    stageOverlayObserver.observe(banner)
                }
                scheduleRelayoutLuckyCards()
                if (relayoutTimer) {
                    clearTimeout(relayoutTimer)
                }
                relayoutTimer = setTimeout(() => relayoutLuckyCards(), 700)
            })
        })
    }
    function render() {
        if (renderer.value) {
            renderer.value.render(scene.value, camera.value)
        }
    }
    /**
     * @description: 位置变换
     * @param targets 目标位置
     * @param duration 持续时间
     */
    function transform(targets: any[], duration: number) {
        TWEEN.removeAll()
        if (intervalTimer.value) {
            clearInterval(intervalTimer.value)
            intervalTimer.value = null
            randomBallData('sphere')
        }

        return new Promise((resolve) => {
            const objLength = objects.value.length
            for (let i = 0; i < objLength; ++i) {
                const object = objects.value[i]
                const target = targets[i]
                new TWEEN.Tween(object.position)
                    .to({ x: target.position.x, y: target.position.y, z: target.position.z }, Math.random() * duration + duration)
                    .easing(TWEEN.Easing.Exponential.InOut)
                    .start()

                new TWEEN.Tween(object.rotation)
                    .to({ x: target.rotation.x, y: target.rotation.y, z: target.rotation.z }, Math.random() * duration + duration)
                    .easing(TWEEN.Easing.Exponential.InOut)
                    .start()
                    .onComplete(() => {
                        if (luckyCardList.value.length) {
                            luckyCardList.value.forEach((cardIndex: any) => {
                                const item = objects.value[cardIndex]
                                useElementStyle({
                                    element: item.element,
                                    person: {} as any,
                                    index: i,
                                    patternList: patternList.value,
                                    patternColor: patternColor.value,
                                    cardColor: cardColor.value,
                                    cardSize: cardSize.value,
                                    scale: 1,
                                    textSize: textSize.value,
                                    mod: 'sphere',
                                    ticketMode: ticketMode.value,
                                })
                            })
                        }
                        luckyTargets.value = []
                        luckyCardList.value = []
                        canOperate.value = true
                    })
            }

            // 这个补间用来在位置与旋转补间同步执行，通过onUpdate在每次更新数据后渲染scene和camera
            new TWEEN.Tween({})
                .to({}, duration * 2)
                .onUpdate(render)
                .start()
                .onComplete(() => {
                    canOperate.value = true
                    resolve('')
                })
        })
    }
    /**
     * @description: 窗口大小改变时重新设置渲染器的大小
     */
    function onWindowResize() {
        camera.value.aspect = window.innerWidth / window.innerHeight
        camera.value.updateProjectionMatrix()

        renderer.value.setSize(window.innerWidth, window.innerHeight)
        render()
        scheduleRelayoutLuckyCards()
    }

    /**
     * [animation update all tween && controls]
     */
    function animation() {
        TWEEN.update()
        if (isRolling.value && scene.value) {
            scene.value.rotation.y += 0.115
            scene.value.rotation.x = 0.12
            render()
        }
        if (controls.value) {
            controls.value.update()
        }
        animationFrameId.value = requestAnimationFrame(animation)
    }
    /**
     * @description: 旋转的动画
     * @param rotateY 绕y轴旋转圈数
     * @param duration 持续时间，单位秒
     */
    function rollBall(rotateY: number, duration: number) {
        TWEEN.removeAll()
        isRolling.value = false

        return new Promise((resolve) => {
            ballRotationY.value = scene.value.rotation.y + Math.PI * rotateY * 2
            const rotateObj = new TWEEN.Tween(scene.value.rotation)
            rotateObj
                .to(
                    {
                        x: 0,
                        y: ballRotationY.value,
                        z: 0,
                    },
                    duration * 1000,
                )
                .easing(TWEEN.Easing.Cubic.InOut)
                .onUpdate(render)
                .start()
                .onStop(() => {
                    resolve('')
                })
                .onComplete(() => {
                    resolve('')
                })
        })
    }
    /**
     * @description: 视野转回正面
     */
    function resetCamera() {
        new TWEEN.Tween(camera.value.position)
            .to(
                {
                    x: 0,
                    y: 0,
                    z: 3000,
                },
                1000,
            )
            .onUpdate(render)
            .start()
            .onComplete(() => {
                new TWEEN.Tween(camera.value.rotation)
                    .to(
                        {
                            x: 0,
                            y: 0,
                            z: 0,
                        },
                        1000,
                    )
                    .onUpdate(render)
                    .start()
                    .onComplete(() => {
                        camera.value.position.y = 0
                        camera.value.position.x = 0
                        camera.value.position.z = 3000
                        camera.value.rotation.x = 0
                        camera.value.rotation.y = 0
                        camera.value.rotation.z = -0
                        controls.value.reset()
                        render()
                    })
            })
    }

    /**
     * @description: 开始抽奖音乐
     */
    function startLotteryMusic() {
        if (!isPlayWinMusic.value) {
            return
        }
        if (lotteryMusic.value) {
            lotteryMusic.value.pause()
            lotteryMusic.value = null
        }

        lotteryMusic.value = new Audio(worldCupAudio)
        lotteryMusic.value.loop = true
        lotteryMusic.value.volume = 0.7

        lotteryMusic.value.play().catch((error) => {
            console.error('播放抽奖音乐失败:', error)
        })
    }

    /**
     * @description: 停止抽奖音乐
     */
    function stopLotteryMusic() {
        if (!isPlayWinMusic.value) {
            return
        }
        if (lotteryMusic.value) {
            lotteryMusic.value.pause()
            lotteryMusic.value = null
        }
    }

    /**
     * @description: 播放结束音效
     */
    function playEndSound() {
        if (!isPlayWinMusic.value) {
            return
        }
        console.log('准备播放结束音效', dongSound)

        // 清理已结束的音频
        playingAudios.value = playingAudios.value.filter(audio => !audio.ended)

        try {
            const endSound = new Audio(dongSound)
            endSound.volume = 1.0

            // 简化播放逻辑
            const playPromise = endSound.play()

            if (playPromise) {
                playPromise
                    .then(() => {
                        console.log('结束音效播放成功')
                        playingAudios.value.push(endSound)
                    })
                    .catch((err) => {
                        console.error('播放失败:', err.name, err.message)
                        if (err.name === 'NotAllowedError') {
                            console.warn('自动播放被阻止，需用户交互后播放')
                        }
                    })
            }

            endSound.onended = () => {
                console.log('结束音效播放完成')
                const index = playingAudios.value.indexOf(endSound)
                if (index > -1)
                    playingAudios.value.splice(index, 1)
            }
        }
        catch (error) {
            console.error('创建音频对象失败:', error)
        }
    }

    /**
     * @description: 重置音频状态
     */
    function resetAudioState() {
        if (!isPlayWinMusic.value) {
            return
        }
        // 停止抽奖音乐
        stopLotteryMusic()

        // 清理所有正在播放的音频
        playingAudios.value.forEach((audio) => {
            if (!audio.ended && !audio.paused) {
                audio.pause()
            }
        })
        playingAudios.value = []
    }

    /**
     * @description: 开始抽奖，由横铺变换为球体（或其他图形）
     * @returns 随机抽取球数据
     */
    /// <IP_ADDRESS>description 进入抽奖准备状态
    async function enterLottery() {
        if (!canOperate.value) {
            return
        }

        // 重置音频状态
        resetAudioState()

        // 预加载音频资源以解决浏览器自动播放策略
        try {
            const audioContext = window.AudioContext || (window as any).webkitAudioContext
            if (audioContext) {
                console.log('音频上下文可用')
            }
        }
        catch (e) {
            console.warn('音频上下文不可用:', e)
        }

        if (!intervalTimer.value) {
            randomBallData()
        }
        if (patternList.value.length) {
            for (let i = 0; i < patternList.value.length; i++) {
                const cardNo = patternList.value[i]
                if (cardNo >= 1 && cardNo <= objects.value.length) {
                    objects.value[cardNo - 1].element.style.backgroundColor = rgba(cardColor.value, Math.random() * 0.5 + 0.25)
                }
            }
        }
        canOperate.value = false
        isRolling.value = false
        luckyEggs.value = []
        eggCardIndexMap.clear()
        objects.value.forEach((obj) => {
            if (obj.element) {
                obj.element.style.opacity = '1'
            }
        })
        await transform(targets.sphere, 1000)
        currentStatus.value = LotteryStatus.ready
        rollBall(0.25, 2000)
    }
    /**
     * @description 开始抽奖
     */
    function startLottery(overrideCount?: number) {
        if (!canOperate.value) {
            return
        }
        // 验证是否已抽完全部奖项
        if (currentPrize.value.isUsed || !currentPrize.value) {
            toast.open({
                message: i18n.global.t('error.personIsAllDone'),
                type: 'warning',
                position: 'top-right',
                duration: 10000,
            })

            return
        }
        personPool.value = currentPrize.value.isAll ? [...notThisPrizePersonList.value] : [...notPersonList.value]
        let leftover = 0
        if (currentPrize.value.isUniversal) {
            const batchTarget = getPrizeBatchTarget(currentPrize.value)
            const plan = resolveUniversalBatch(personPool.value.length, batchTarget, tableData.value.length)
            if (plan.empty) {
                currentPrize.value.count = currentPrize.value.isUsedCount
                currentPrize.value.isUsed = true
                prizeConfig.updatePrizeConfig(currentPrize.value)
                toast.open({
                    message: '可参与阳光普照的券号已全部抽完',
                    type: 'warning',
                    position: 'top-right',
                    duration: 6000,
                })
                return
            }
            luckyCount.value = plan.luckyCount
            if (typeof overrideCount === 'number' && overrideCount > 0) {
                luckyCount.value = Math.min(Math.floor(overrideCount), personPool.value.length, Math.max(1, tableData.value.length))
            }
            leftover = luckyCount.value
        }
        else {
            const requiredPoolCount = typeof overrideCount === 'number' && overrideCount > 0
                ? overrideCount
                : currentPrize.value.count - currentPrize.value.isUsedCount
            if (personPool.value.length < requiredPoolCount) {
                toast.open({
                    message: i18n.global.t('error.personNotEnough'),
                    type: 'warning',
                    position: 'top-right',
                    duration: 10000,
                })

                return
            }
            // 默认置为单次抽奖最大个数
            luckyCount.value = SINGLE_TIME_MAX_PERSON_COUNT
            // 还剩多少人未抽（含当前分段剩余名额）
            leftover = getPrizeBatchTarget(currentPrize.value)
            luckyCount.value = leftover < luckyCount.value ? leftover : luckyCount.value
            if (typeof overrideCount === 'number' && overrideCount > 0) {
                luckyCount.value = Math.min(Math.floor(overrideCount), personPool.value.length)
            }
        }
        originalBatchCount.value = luckyCount.value
        markedUnclaimedIds.value = []
        // 重构抽奖函数
        luckyTargets.value = getRandomElements(personPool.value, luckyCount.value)
        luckyTargets.value.forEach((item) => {
            const index = personPool.value.findIndex(person => person.id === item.id)
            if (index > -1) {
                personPool.value.splice(index, 1)
            }
        })

        toast.open({
            // message: `现在抽取${currentPrize.value.name} ${leftover}人`,
            message: i18n.global.t('error.startDraw', { count: currentPrize.value.name, leftover }),
            type: 'default',
            position: 'top-left',
            duration: 6000,
        })

        // 开始播放抽奖音乐
        startLotteryMusic()

        luckyEggs.value = []
        eggCardIndexMap.clear()
        currentStatus.value = LotteryStatus.running
        TWEEN.removeAll()
        isRolling.value = true
        if (definiteTime.value) {
            setTimeout(() => {
                if (currentStatus.value === LotteryStatus.running) {
                    stopLottery()
                }
            }, definiteTime.value * 1000)
        }
    }
    /**
     * @description: 停止抽奖，抽出幸运人
     */
    async function stopLottery() {
        if (!canOperate.value) {
            return
        }
        // 停止抽奖音乐
        stopLotteryMusic()

        // 播放结束音效
        playEndSound()

        canOperate.value = false
        isRolling.value = false
        resetCamera()

        // 球体平滑减速并停在整圈位置，避免瞬间跳回 0 角度
        const currentRotY = scene.value ? scene.value.rotation.y : 0
        const targetRotY = Math.ceil(currentRotY / (Math.PI * 2)) * Math.PI * 2
        if (scene.value) {
            new TWEEN.Tween(scene.value.rotation)
                .to({ x: 0, y: targetRotY, z: 0 }, 1200)
                .easing(TWEEN.Easing.Cubic.Out)
                .onUpdate(render)
                .start()
        }

        const windowSize = { width: window.innerWidth, height: window.innerHeight }
        const totalLuckyCount = luckyTargets.value.length
        const eggLabelByPerson = new Map<number | string, string>()
        luckyEggs.value = []
        luckyTargets.value.forEach((person) => {
            if (!funEasterEgg.value) {
                return
            }
            const egg = getTicketEasterEgg(person.uid, true)
            if (egg.egg) {
                eggLabelByPerson.set(person.id, egg.label)
                luckyEggs.value.push({ code: formatTicketCode(person.uid), label: egg.label, text: egg.text })
            }
        })
        let landedCount = 0
        luckyTargets.value.forEach((person: IPersonConfig, index: number) => {
            const cardIndex = selectCard(luckyCardList.value, tableData.value.length, person.id)
            luckyCardList.value.push(cardIndex)
            const item = objects.value[cardIndex]
            if (!item) {
                landedCount++
                return
            }
            const { xTable, yTable, scale } = useElementPosition(
                item,
                rowCount.value,
                totalLuckyCount,
                { width: cardSize.value.width, height: cardSize.value.height },
                windowSize,
                index,
                getStageSafeInsets(),
            )
            const delay = index * (totalLuckyCount > 40 ? 30 : 90)
            new TWEEN.Tween(item.position)
                .to({
                    x: xTable,
                    y: yTable,
                    z: 1000,
                }, 1100)
                .delay(delay)
                .easing(TWEEN.Easing.Exponential.InOut)
                .onStart(() => {
                    item.element = useElementStyle({
                        element: item.element,
                        person,
                        index: cardIndex,
                        patternList: patternList.value,
                        patternColor: patternColor.value,
                        cardColor: luckyColor.value,
                        cardSize: { width: cardSize.value.width, height: cardSize.value.height },
                        scale,
                        textSize: textSize.value,
                        mod: 'lucky',
                        ticketMode: ticketMode.value,
                        eggLabel: eggLabelByPerson.get(person.id) || '',
                    })
                    if (eggLabelByPerson.has(person.id)) {
                        eggCardIndexMap.set(cardIndex, eggLabelByPerson.get(person.id)!)
                    }
                    render()
                })
                .onUpdate(render)
                .start()
                .onComplete(() => {
                    landedCount++
                    playWinMusic()
                    confettiFire(index, 3)
                    if (landedCount >= totalLuckyCount) {
                        canOperate.value = true
                        currentStatus.value = LotteryStatus.end
                    }
                })
            new TWEEN.Tween(item.rotation)
                .to({
                    x: 0,
                    y: 0,
                    z: 0,
                }, 900)
                .delay(delay)
                .easing(TWEEN.Easing.Exponential.InOut)
                .onUpdate(render)
                .start()
        })
        const winnerIndexSet = new Set(luckyCardList.value)
        objects.value.forEach((obj, idx) => {
            if (obj.element) {
                obj.element.style.transition = 'opacity 0.6s ease'
                obj.element.style.opacity = winnerIndexSet.has(idx) ? '1' : '0.32'
            }
        })
        if (!totalLuckyCount) {
            canOperate.value = true
            currentStatus.value = LotteryStatus.end
        }
    }
    // 播放音频，中将卡片越多audio对象越多，声音越大
    function playWinMusic() {
        if (!isPlayWinMusic.value) {
            return
        }
        // 清理已结束的音频
        playingAudios.value = playingAudios.value.filter(audio => !audio.ended && !audio.paused)

        if (playingAudios.value.length > maxAudioLimit) {
            console.log('音频播放数量已达到上限，请勿重复播放')
            return
        }

        const enterNewAudio = new Audio(enterAudio)
        enterNewAudio.volume = 0.8

        playingAudios.value.push(enterNewAudio)
        enterNewAudio.play()
            .then(() => {
                // 当音频播放结束后，从数组中移除
                enterNewAudio.onended = () => {
                    const index = playingAudios.value.indexOf(enterNewAudio)
                    if (index > -1) {
                        playingAudios.value.splice(index, 1)
                    }
                }
            })
            .catch((error) => {
                console.error('播放音频失败:', error)
                // 如果播放失败，也从数组中移除
                const index = playingAudios.value.indexOf(enterNewAudio)
                if (index > -1) {
                    playingAudios.value.splice(index, 1)
                }
            })

        // 播放错误时从数组中移除
        enterNewAudio.onerror = () => {
            const index = playingAudios.value.indexOf(enterNewAudio)
            if (index > -1) {
                playingAudios.value.splice(index, 1)
            }
        }
    }
    /**
     * @description: 继续,意味着这抽奖作数，计入数据库
     */
    async function continueLottery() {
        if (!canOperate.value) {
            return
        }
        const batchPrizeId = currentPrize.value.id
        const batchPrizeName = currentPrize.value.name
        const isTemporary = !prizeConfig.prizeConfig.prizeList.some((item: IPrizeConfig) => String(item.id) === String(batchPrizeId))
        const winnersSnapshot = luckyTargets.value.map(item => ({
            personId: item.id,
            name: item.name,
            uid: item.uid,
        }))
        const customCount = currentPrize.value.separateCount
        if (customCount && customCount.enable && customCount.countList.length > 0) {
            for (let i = 0; i < customCount.countList.length; i++) {
                if (customCount.countList[i].isUsedCount < customCount.countList[i].count) {
                    customCount.countList[i].isUsedCount += luckyCount.value
                    break
                }
            }
        }
        currentPrize.value.isUsedCount += luckyCount.value
        luckyCount.value = 0
        if (currentPrize.value.isUsedCount >= currentPrize.value.count) {
            currentPrize.value.isUsed = true
            currentPrize.value.isUsedCount = currentPrize.value.count
        }
        personConfig.addAlreadyPersonList(luckyTargets.value, currentPrize.value)
        prizeConfig.updatePrizeConfig(currentPrize.value)
        lotteryRecordStore.addBatch({
            prizeId: batchPrizeId,
            prizeName: batchPrizeName,
            isTemporary,
            winners: winnersSnapshot,
        })
        await enterLottery()
    }
    /**
     * @description: 放弃本次抽奖，回到初始状态
     */
    function quitLottery() {
        // 停止抽奖音乐
        stopLotteryMusic()

        enterLottery()
        currentStatus.value = LotteryStatus.init
    }

    /**
     * @description: 随机替换卡片中的数据（不改变原有的值，只是显示）
     * @param {string} mod 模式
     */
    function randomBallData(mod: 'default' | 'lucky' | 'sphere' = 'default') {
        intervalTimer.value = setInterval(() => {
            const len = tableData.value.length
            if (len < 2 || cardPersons.value.length !== len) {
                return
            }
            const changedSet = new Set<number>()
            for (let i = 0; i < 4; i++) {
                const a = Math.floor(Math.random() * len)
                const b = Math.floor(Math.random() * len)
                if (a === b || luckyCardList.value.includes(a) || luckyCardList.value.includes(b)) {
                    continue
                }
                const tmp = cardPersons.value[a]
                cardPersons.value[a] = cardPersons.value[b]
                cardPersons.value[b] = tmp
                changedSet.add(a)
                changedSet.add(b)
            }
            for (const idx of changedSet) {
                if (!objects.value[idx] || !objects.value[idx].element) {
                    continue
                }
                objects.value[idx].element = useElementStyle({
                    element: objects.value[idx].element,
                    person: cardPersons.value[idx],
                    index: idx,
                    patternList: patternList.value,
                    patternColor: patternColor.value,
                    cardColor: cardColor.value,
                    cardSize: { width: cardSize.value.width, height: cardSize.value.height },
                    textSize: textSize.value,
                    scale: 1,
                    mod,
                    type: 'change',
                    ticketMode: ticketMode.value,
                })
            }
        }, 200)
    }
    /**
     * @description: 键盘监听，快捷键操作
     */
    function listenKeyboard(e: any) {
        if ((e.keyCode !== 32 || e.keyCode !== 27) && !canOperate.value) {
            return
        }
        if (e.keyCode === 27 && currentStatus.value === LotteryStatus.running) {
            quitLottery()
        }
        if (e.keyCode !== 32) {
            return
        }
        switch (currentStatus.value) {
            case LotteryStatus.init:
                enterLottery()
                break
            case LotteryStatus.ready:
                startLottery()
                break
            case LotteryStatus.running:
                stopLottery()
                break
            case LotteryStatus.end:
                continueLottery()
                break
            default:
                break
        }
    }
    /**
     * @description: 清理资源，避免内存溢出
     */
    function cleanup() {
        isRolling.value = false
        // 停止所有Tween动画
        TWEEN.removeAll()

        // 清理动画循环
        if ((window as any).cancelAnimationFrame) {
            (window as any).cancelAnimationFrame(animationFrameId.value)
        }
        clearInterval(intervalTimer.value)
        intervalTimer.value = null

        // 停止抽奖音乐
        stopLotteryMusic()

        // 清理所有音频资源
        playingAudios.value.forEach((audio) => {
            if (!audio.ended && !audio.paused) {
                audio.pause()
            }
            // 释放音频资源
            audio.src = ''
            audio.load()
        })
        playingAudios.value = []

        if (scene.value) {
            scene.value.traverse((object: Object3D) => {
                if ((object as any).material) {
                    if (Array.isArray((object as any).material)) {
                        (object as any).material.forEach((material: Material) => {
                            material.dispose()
                        })
                    }
                    else {
                        (object as any).material.dispose()
                    }
                }
                if ((object as any).geometry) {
                    (object as any).geometry.dispose()
                }
                if ((object as any).texture) {
                    (object as any).texture.dispose()
                }
            })
            scene.value.clear()
        }

        if (objects.value) {
            objects.value.forEach((object) => {
                if (object.element) {
                    object.element.remove()
                }
            })
            objects.value = []
        }

        if (controls.value) {
            controls.value.removeEventListener('change')
            controls.value.dispose()
        }
        stageOverlayObserver?.disconnect()
        stageOverlayObserver = null
        if (relayoutRafId !== null) {
            cancelAnimationFrame(relayoutRafId)
            relayoutRafId = null
        }
        if (relayoutTimer) {
            clearTimeout(relayoutTimer)
            relayoutTimer = null
        }
        //   移除所有事件监听
        window.removeEventListener('resize', onWindowResize)
        scene.value = null
        camera.value = null
        renderer.value = null
        controls.value = null
    }
    /**
     * @description: 设置默认人员列表
     */
    function refreshCardStyles() {
        const winnerBySlot = new Map<number, { person: IPersonConfig, order: number }>()
        luckyCardList.value.forEach((cardIndex, order) => {
            if (luckyTargets.value[order]) {
                winnerBySlot.set(cardIndex, { person: luckyTargets.value[order], order })
            }
        })
        objects.value.forEach((obj, idx) => {
            if (!obj || !obj.element) {
                return
            }
            const luckySlot = currentStatus.value === LotteryStatus.end && winnerBySlot.has(idx)
            const mod = luckySlot ? 'lucky' : (currentStatus.value === LotteryStatus.init ? 'default' : 'sphere')
            const person = luckySlot ? winnerBySlot.get(idx)!.person : (cardPersons.value[idx] || tableData.value[idx] || {} as IPersonConfig)
            let scale = 1
            if (luckySlot) {
                const pos = useElementPosition(
                    obj,
                    rowCount.value,
                    luckyTargets.value.length,
                    { width: cardSize.value.width, height: cardSize.value.height },
                    { width: window.innerWidth, height: window.innerHeight },
                    winnerBySlot.get(idx)!.order,
                    getStageSafeInsets(),
                )
                scale = pos.scale
                obj.position.set(pos.xTable, pos.yTable, 1000)
            }
            useElementStyle({
                element: obj.element,
                person,
                index: idx,
                patternList: patternList.value,
                patternColor: patternColor.value,
                cardColor: luckySlot ? luckyColor.value : cardColor.value,
                cardSize: { width: cardSize.value.width, height: cardSize.value.height },
                scale,
                textSize: textSize.value,
                mod,
                ticketMode: ticketMode.value,
                eggLabel: luckySlot ? (eggCardIndexMap.get(idx) || '') : '',
            })
        })
        render()
    }

    function toggleUnclaimedMark(personId: number | string) {
        const strId = String(personId)
        if (markedUnclaimedIds.value.some(id => String(id) === strId)) {
            markedUnclaimedIds.value = markedUnclaimedIds.value.filter(id => String(id) !== strId)
        }
        else {
            markedUnclaimedIds.value = [...markedUnclaimedIds.value, personId]
        }
    }

    function pickPreviewCandidates(count: number, excludeIds: Array<number | string>): IPersonConfig[] {
        if (count <= 0) {
            return []
        }
        const basePool = currentPrize.value.isAll ? [...notThisPrizePersonList.value] : [...notPersonList.value]
        const excludeSet = new Set(excludeIds.map(id => String(id)))
        const filtered = basePool.filter(p => !excludeSet.has(String(p.id)))
        if (filtered.length >= count) {
            return getRandomElements(filtered, count)
        }
        return getRandomElements(basePool, Math.min(count, basePool.length))
    }

    function buildEggMapForList(list: IPersonConfig[]) {
        const eggByPerson = new Map<number | string, string>()
        luckyEggs.value = []
        eggCardIndexMap.clear()
        for (const person of list) {
            if (!funEasterEgg.value) {
                continue
            }
            const egg = getTicketEasterEgg(person.uid, true)
            if (egg.egg) {
                eggByPerson.set(person.id, egg.label)
                luckyEggs.value.push({ code: formatTicketCode(person.uid), label: egg.label, text: egg.text })
            }
        }
        return eggByPerson
    }

    function layoutPreviewWinners(nextWinners: IPersonConfig[]) {
        canOperate.value = false
        TWEEN.removeAll()

        const oldCardIndices = [...luckyCardList.value]
        const newCardIndices: number[] = []
        nextWinners.forEach((person) => {
            const ci = selectCard(newCardIndices, tableData.value.length, person.id)
            newCardIndices.push(ci)
        })
        // 先同步更新 luckyCardList，防止 200ms 刷字定时器覆盖中奖卡
        luckyCardList.value = newCardIndices
        luckyTargets.value = nextWinners
        luckyCount.value = nextWinners.length

        const eggByPerson = buildEggMapForList(nextWinners)
        const newCardSet = new Set(newCardIndices)
        const windowSize = { width: window.innerWidth, height: window.innerHeight }
        const total = nextWinners.length
        let landed = 0

        objects.value.forEach((obj, idx) => {
            if (!obj || !obj.element) {
                return
            }
            obj.element.style.transition = 'opacity 0.5s ease'
            obj.element.style.opacity = newCardSet.has(idx) ? '1' : '0.3'
            if (oldCardIndices.includes(idx) && !newCardSet.has(idx) && targets.sphere[idx]) {
                const sp = targets.sphere[idx]
                new TWEEN.Tween(obj.position)
                    .to({ x: sp.position.x, y: sp.position.y, z: sp.position.z }, 700)
                    .easing(TWEEN.Easing.Exponential.InOut)
                    .onStart(() => {
                        obj.element = useElementStyle({
                            element: obj.element,
                            person: cardPersons.value[idx] || tableData.value[idx] || ({} as IPersonConfig),
                            index: idx,
                            patternList: patternList.value,
                            patternColor: patternColor.value,
                            cardColor: cardColor.value,
                            cardSize: { width: cardSize.value.width, height: cardSize.value.height },
                            scale: 1,
                            textSize: textSize.value,
                            mod: 'sphere',
                            ticketMode: ticketMode.value,
                        })
                    })
                    .onUpdate(render)
                    .start()
            }
        })

        nextWinners.forEach((person, order) => {
            const cardIndex = newCardIndices[order]
            const item = objects.value[cardIndex]
            if (!item) {
                landed++
                return
            }
            const { xTable, yTable, scale } = useElementPosition(
                item,
                rowCount.value,
                total,
                { width: cardSize.value.width, height: cardSize.value.height },
                windowSize,
                order,
                getStageSafeInsets(),
            )
            const delay = order * 45
            new TWEEN.Tween(item.position)
                .to({ x: xTable, y: yTable, z: 1000 }, 850)
                .delay(delay)
                .easing(TWEEN.Easing.Exponential.InOut)
                .onStart(() => {
                    item.element = useElementStyle({
                        element: item.element,
                        person,
                        index: cardIndex,
                        patternList: patternList.value,
                        patternColor: patternColor.value,
                        cardColor: luckyColor.value,
                        cardSize: { width: cardSize.value.width, height: cardSize.value.height },
                        scale,
                        textSize: textSize.value,
                        mod: 'lucky',
                        ticketMode: ticketMode.value,
                        eggLabel: eggByPerson.get(person.id) || '',
                    })
                    if (eggByPerson.has(person.id)) {
                        eggCardIndexMap.set(cardIndex, eggByPerson.get(person.id)!)
                    }
                    render()
                })
                .onUpdate(render)
                .start()
                .onComplete(() => {
                    landed++
                    if (landed >= total) {
                        canOperate.value = true
                        currentStatus.value = LotteryStatus.end
                        render()
                    }
                })
            new TWEEN.Tween(item.rotation)
                .to({ x: 0, y: 0, z: 0 }, 700)
                .delay(delay)
                .easing(TWEEN.Easing.Exponential.InOut)
                .onUpdate(render)
                .start()
        })
        confettiFire(0, 2)
        render()
        if (!total) {
            canOperate.value = true
            currentStatus.value = LotteryStatus.end
        }
    }

    function previewReplaceMarked() {
        if (!markedUnclaimedIds.value.length || !canOperate.value) {
            return 0
        }
        const markedSet = new Set(markedUnclaimedIds.value.map(id => String(id)))
        const remaining = luckyTargets.value.filter(p => !markedSet.has(String(p.id)))
        const removedCount = luckyTargets.value.length - remaining.length
        const excluded = [...remaining.map(p => p.id), ...markedUnclaimedIds.value]
        const added = pickPreviewCandidates(removedCount, excluded)
        const next = [...remaining, ...added]
        markedUnclaimedIds.value = []
        layoutPreviewWinners(next)
        toast.open({
            message: `已将 ${removedCount} 个无人认领券号替换为新的 ${added.length} 个券号，确认无误后点「继续」入库`,
            type: 'success',
            position: 'top-right',
            duration: 5000,
        })
        return added.length
    }

    function previewRemoveMarkedOnly() {
        if (!markedUnclaimedIds.value.length || !canOperate.value) {
            return 0
        }
        const markedSet = new Set(markedUnclaimedIds.value.map(id => String(id)))
        const remaining = luckyTargets.value.filter(p => !markedSet.has(String(p.id)))
        const removedCount = luckyTargets.value.length - remaining.length
        markedUnclaimedIds.value = []
        layoutPreviewWinners(remaining)
        toast.open({
            message: `已剔除 ${removedCount} 个券号，确认入库后剩余名额可后续再抽`,
            type: 'success',
            position: 'top-right',
            duration: 4500,
        })
        return removedCount
    }

    function previewRedrawAll() {
        if (!canOperate.value) {
            return 0
        }
        const targetCount = originalBatchCount.value || luckyTargets.value.length
        const oldIds = luckyTargets.value.map(p => p.id)
        const next = pickPreviewCandidates(targetCount, oldIds)
        markedUnclaimedIds.value = []
        layoutPreviewWinners(next)
        toast.open({
            message: `已重新抽取整批 ${next.length} 个券号（原预览券号本次不再参与）`,
            type: 'success',
            position: 'top-right',
            duration: 4500,
        })
        return next.length
    }

    async function runMakeupDrawOnStage(prizeId: number | string, count: number): Promise<boolean> {
        if (!count || count < 1 || !canOperate.value || currentStatus.value === LotteryStatus.running) {
            return false
        }
        if (currentStatus.value === LotteryStatus.end) {
            toast.open({
                message: '当前屏幕还有未确认的预览名单，请先点「继续」入库后再执行补抽',
                type: 'warning',
                position: 'top-right',
                duration: 5000,
            })
            return false
        }
        const official = prizeConfig.getPrizeConfig.find(p => String(p.id) === String(prizeId))
        if (official) {
            prizeConfig.setCurrentPrize(official)
        }
        if (currentStatus.value === LotteryStatus.init) {
            await enterLottery()
        }
        objects.value.forEach((obj) => {
            if (obj?.element) {
                obj.element.style.opacity = '1'
            }
        })
        startLottery(count)
        return Number(currentStatus.value) === Number(LotteryStatus.running)
    }

    function refreshAfterInPlaceUndo() {
        tableData.value = initTableData({ allPersonList: allPersonList.value, rowCount: rowCount.value })
        cardPersons.value = tableData.value.map(p => ({ ...p }))
        luckyTargets.value = []
        luckyCardList.value = []
        eggCardIndexMap.clear()
        luckyEggs.value = []
        markedUnclaimedIds.value = []
        originalBatchCount.value = 0
        objects.value.forEach((obj, idx) => {
            if (obj && obj.element && tableData.value[idx]) {
                obj.element.style.transition = 'opacity 0.4s ease'
                obj.element.style.opacity = '1'
                obj.element = useElementStyle({
                    element: obj.element,
                    person: tableData.value[idx],
                    index: idx,
                    patternList: patternList.value,
                    patternColor: patternColor.value,
                    cardColor: cardColor.value,
                    cardSize: { width: cardSize.value.width, height: cardSize.value.height },
                    scale: 1,
                    textSize: textSize.value,
                    mod: currentStatus.value === LotteryStatus.init ? 'default' : 'sphere',
                    ticketMode: ticketMode.value,
                })
            }
        })
        resetCamera()
        render()
    }

    async function setDefaultPersonList() {
        const db = new IndexDb('person', ['allPersonList', 'alreadyPersonList'], 1, ['createTime']) as any
        const now = Date.now()
        const list = defaultPersonList.map((item: any, idx: number) => ({
            ...JSON.parse(JSON.stringify(item)),
            id: uuidv4(),
            uuid: uuidv4(),
            avatar: '',
            createTime: new Date(now + idx).toISOString(),
            updateTime: new Date(now + idx).toISOString(),
        }))
        personConfig.personConfig.allPersonList = list
        personConfig.personConfig.alreadyPersonList = []
        await db.dbStore.table('allPersonList').clear()
        await db.dbStore.table('allPersonList').bulkPut(list)
        await db.dbStore.table('alreadyPersonList').clear()
        window.location.reload()
    }
    const init = () => {
        const startTime = Date.now()
        const maxWaitTime = 2000 // 2秒

        const checkAndInit = () => {
            // 如果人员列表有数据或者等待时间超过2秒，则执行初始化
            if (allPersonList.value.length > 0 || (Date.now() - startTime) >= maxWaitTime) {
                console.log('初始化完成')
                tableData.value = initTableData({ allPersonList: allPersonList.value, rowCount: rowCount.value })
                cardPersons.value = tableData.value.map(p => ({ ...p }))
                initThreeJs()
                animation()
                containerRef.value!.style.color = `${textColor}`
                randomBallData()
                window.addEventListener('keydown', listenKeyboard)
                isInitialDone.value = true
            }
            else {
                console.log('等待人员列表数据...')
                // 继续等待
                setTimeout(checkAndInit, 100) // 每100毫秒检查一次
            }
        }

        checkAndInit()
    }
    onMounted(() => {
        init()
    })
    onUnmounted(() => {
        nextTick(() => {
            cleanup()
        })
        clearInterval(intervalTimer.value)
        intervalTimer.value = null
        window.removeEventListener('keydown', listenKeyboard)
    })

    return {
        setDefaultPersonList,
        startLottery,
        continueLottery,
        quitLottery,
        containerRef,
        stopLottery,
        enterLottery,
        tableData,
        currentStatus,
        isInitialDone,
        titleFont,
        titleFontSyncGlobal,
        luckyTargets,
        luckyEggs,
        refreshCardStyles,
        markedUnclaimedIds,
        toggleUnclaimedMark,
        previewReplaceMarked,
        previewRemoveMarkedOnly,
        previewRedrawAll,
        runMakeupDrawOnStage,
        refreshAfterInPlaceUndo,
    }
}
