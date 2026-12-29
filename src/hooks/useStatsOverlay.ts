import { onMounted, onUnmounted, ref } from 'vue'

const isStatsOpen = ref(false)

function onKeydown(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) {
        return
    }
    const target = e.target as HTMLElement | null
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return
    }
    if (e.key.toLowerCase() === 's') {
        e.preventDefault()
        isStatsOpen.value = !isStatsOpen.value
    }
}

export function useStatsOverlay() {
    function openStats() {
        isStatsOpen.value = true
    }

    function closeStats() {
        isStatsOpen.value = false
    }

    function toggleStats() {
        isStatsOpen.value = !isStatsOpen.value
    }

    function bindStatsHotkey() {
        onMounted(() => window.addEventListener('keydown', onKeydown))
        onUnmounted(() => window.removeEventListener('keydown', onKeydown))
    }

    return {
        isStatsOpen,
        openStats,
        closeStats,
        toggleStats,
        bindStatsHotkey,
    }
}
