import type { Ref } from 'vue'
import { onUnmounted, watch } from 'vue'

/**
 * 弹窗打开期间拦截冒泡到 window 的键盘事件，防止输入空格/ESC 误触发后台抽奖快捷键
 * 使用 capture + stopImmediatePropagation 拦截同节点上的原有监听器
 */
export function useModalKeyGuard(isOpen: Ref<boolean>, onClose?: () => void) {
    function handler(e: KeyboardEvent) {
        if (!isOpen.value) {
            return
        }
        if (e.key === 'Escape' && onClose) {
            e.preventDefault()
            onClose()
        }
        e.stopImmediatePropagation()
    }

    watch(isOpen, (open) => {
        if (open) {
            window.addEventListener('keydown', handler, true)
        }
        else {
            window.removeEventListener('keydown', handler, true)
        }
    }, { immediate: true })

    onUnmounted(() => {
        window.removeEventListener('keydown', handler, true)
    })
}
