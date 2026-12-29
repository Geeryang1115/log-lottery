import { useFullscreen } from '@vueuse/core'
import { onMounted, onUnmounted, ref, watch } from 'vue'

const { isFullscreen, toggle: toggleFullscreen } = useFullscreen()
const isBigScreen = ref(false)
const syncing = ref(false)

watch(isFullscreen, (value) => {
    if (!value && isBigScreen.value && !syncing.value) {
        isBigScreen.value = false
    }
})

export function useStageDisplay() {
    async function enterFullscreen() {
        if (!isFullscreen.value) {
            await toggleFullscreen().catch(() => {})
        }
    }

    async function exitFullscreen() {
        if (isFullscreen.value) {
            await toggleFullscreen().catch(() => {})
        }
    }

    async function toggleFullScreenMode() {
        await toggleFullscreen().catch(() => {})
    }

    async function enterBigScreen() {
        syncing.value = true
        isBigScreen.value = true
        await enterFullscreen()
        syncing.value = false
    }

    async function exitBigScreen() {
        isBigScreen.value = false
        await exitFullscreen()
    }

    async function toggleBigScreen() {
        if (isBigScreen.value) {
            await exitBigScreen()
        }
        else {
            await enterBigScreen()
        }
    }

    function onStageKeydown(e: KeyboardEvent) {
        const target = e.target as HTMLElement | null
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
            return
        }
        if (e.ctrlKey || e.metaKey || e.altKey) {
            return
        }
        const key = e.key.toLowerCase()
        if (key === 'f') {
            e.preventDefault()
            toggleFullScreenMode()
        }
        else if (key === 'b') {
            e.preventDefault()
            toggleBigScreen()
        }
    }

    function bindStageHotkeys() {
        onMounted(() => window.addEventListener('keydown', onStageKeydown))
        onUnmounted(() => window.removeEventListener('keydown', onStageKeydown))
    }

    return {
        isFullscreen,
        isBigScreen,
        enterFullscreen,
        exitFullscreen,
        toggleFullScreenMode,
        toggleBigScreen,
        enterBigScreen,
        exitBigScreen,
        bindStageHotkeys,
    }
}
