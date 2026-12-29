<script setup lang='ts'>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useToast } from 'vue-toast-notification'
import { X } from 'lucide-vue-next'
import { useMakeupDraw } from '@/hooks/useMakeupDraw'
import { useModalKeyGuard } from '@/hooks/useModalKeyGuard'
import useStore from '@/store'
import { useLotteryRecordStore } from '@/store/lotteryRecord'
import { revokeSelectedFromBatch } from '@/utils/lotteryUndo'

const { isMakeupOpen, makeupRecordId, closeMakeupDialog, triggerStageMakeup } = useMakeupDraw()
useModalKeyGuard(isMakeupOpen, closeMakeupDialog)

const recordStore = useLotteryRecordStore()
const { personConfig, prizeConfig } = useStore()
const toast = useToast()
const router = useRouter()

const selectedIds = ref<string[]>([])
const submitting = ref(false)

watch(isMakeupOpen, (open) => {
    if (open) {
        selectedIds.value = []
        submitting.value = false
    }
})

const record = computed(() => {
    if (makeupRecordId.value) {
        const found = recordStore.records.find(r => r.id === makeupRecordId.value)
        if (found) {
            return found
        }
    }
    return recordStore.lastActiveRecord
})

function toggle(id: number | string) {
    const key = String(id)
    if (selectedIds.value.includes(key)) {
        selectedIds.value = selectedIds.value.filter(x => x !== key)
    }
    else {
        selectedIds.value.push(key)
    }
}

function selectAll() {
    if (!record.value) {
        return
    }
    selectedIds.value = record.value.winners.map(w => String(w.personId))
}

function clearSelection() {
    selectedIds.value = []
}

async function handleRemoveAndMakeup(navigateHomeIfNeeded: boolean) {
    const rec = record.value
    if (!rec || submitting.value || !selectedIds.value.length) {
        return
    }
    submitting.value = true
    const selectedCount = selectedIds.value.length
    const prizeId = rec.prizeId
    try {
        const removed = await revokeSelectedFromBatch(rec.id, selectedIds.value, personConfig, prizeConfig, recordStore)
        if (removed <= 0) {
            toast.open({ message: '所选券号无可撤回的中奖记录（可能已撤销过）', type: 'warning', position: 'top-right' })
            submitting.value = false
            return
        }
        const onHome = router.currentRoute.value.path === '/log-lottery' || router.currentRoute.value.path === '/log-lottery/home'
        if (navigateHomeIfNeeded) {
            triggerStageMakeup(prizeId, removed)
            if (!onHome) {
                await router.push('/log-lottery/home')
            }
        }
        else {
            toast.open({
                message: `已撤回 ${removed} 个无人认领券号并退回奖项名额，差额可在后续正常抽取中补足`,
                type: 'success',
                position: 'top-right',
                duration: 4500,
            })
            closeMakeupDialog()
        }
    }
    catch (err: any) {
        toast.open({ message: `操作失败：${err?.message || '未知错误'}`, type: 'error', position: 'top-right' })
    }
    finally {
        submitting.value = false
    }
}

async function handleRemoveOnly() {
    const rec = record.value
    if (!rec || submitting.value || !selectedIds.value.length) {
        return
    }
    submitting.value = true
    try {
        const removed = await revokeSelectedFromBatch(rec.id, selectedIds.value, personConfig, prizeConfig, recordStore)
        const toastType: 'success' | 'warning' = removed > 0 ? 'success' : 'warning'
        toast.open({
            message: removed > 0 ? `已撤回 ${removed} 个券号并退回奖池，名额已回退` : '所选券号已不在本批记录中',
            type: toastType,
            position: 'top-right',
            duration: 4000,
        })
        closeMakeupDialog()
    }
    finally {
        submitting.value = false
    }
}
</script>

<template>
  <Teleport to="body">
    <Transition name="makeup-fade">
      <div
        v-if="isMakeupOpen"
        class="fixed inset-0 z-[10020] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
        @click.self="closeMakeupDialog"
      >
        <div class="w-full max-w-2xl rounded-2xl bg-[#14110A] border border-[#D4AF37]/55 text-[#F5D061] shadow-2xl p-6 max-h-[88vh] overflow-y-auto">
          <div class="flex items-center justify-between mb-3">
            <h3 class="text-xl font-bold text-[#FFF3B0] tracking-wider">无人认领券号撤回 / 补抽换人</h3>
            <button type="button" class="p-1.5 rounded-lg hover:bg-amber-500/15 cursor-pointer" @click="closeMakeupDialog">
              <X class="w-5 h-5" />
            </button>
          </div>

          <template v-if="record">
            <div class="text-sm text-amber-100/80 rounded-lg bg-black/40 border border-amber-500/20 px-3.5 py-2.5 mb-4">
              批次奖项：<span class="font-bold text-[#FFF3B0]">{{ record.prizeName }}</span>
              <span class="mx-3 opacity-40">|</span>时间：{{ record.time }}
              <span class="mx-3 opacity-40">|</span>当前剩余中奖人数：{{ record.winners.length }}
            </div>

            <div class="flex items-center justify-between text-xs text-amber-200/80 mb-2">
              <span>点击勾选没人认领的券号（已选 {{ selectedIds.length }} 个）</span>
              <div class="flex gap-3">
                <button type="button" class="text-amber-300 underline hover:text-amber-100 cursor-pointer" @click="selectAll">全选</button>
                <button type="button" class="text-amber-300 underline hover:text-amber-100 cursor-pointer" @click="clearSelection">清空</button>
              </div>
            </div>

            <div v-if="record.winners.length" class="flex flex-wrap gap-2.5 p-3 rounded-xl bg-black/35 border border-amber-500/15 max-h-64 overflow-y-auto">
              <button
                v-for="w in record.winners"
                :key="w.personId"
                type="button"
                class="rounded-lg px-3 py-2 text-left border transition-all cursor-pointer min-w-24"
                :class="selectedIds.includes(String(w.personId))
                  ? 'bg-amber-500/25 border-[#F5D061] text-[#FFF3B0] shadow-[0_0_14px_rgba(245,208,97,0.35)]'
                  : 'bg-black/50 border-amber-500/25 text-amber-100 hover:border-amber-400/60'"
                @click="toggle(w.personId)"
              >
                <div class="font-mono font-bold text-lg leading-tight">{{ w.uid }}</div>
                <div class="text-[11px] opacity-75 truncate max-w-24">{{ w.name }}</div>
              </button>
            </div>
            <p v-else class="text-sm text-amber-200/60 py-3">本批次中奖记录已全部撤回。</p>

            <div class="mt-4 text-xs text-amber-200/70 leading-relaxed bg-amber-950/20 rounded-lg p-3 border border-amber-500/15">
              补抽说明：系统先从本批移除勾选的券号并回退奖项已抽人数与分批计数，随后自动在当前奖项重新抽取相同数量的新券号（仅针对当前预览为空或非滚动状态在舞台执行）。若不想立刻补抽，可选择「仅撤回选中」。
            </div>

            <div class="mt-5 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                class="px-4 py-2 rounded-full border border-amber-500/35 text-amber-200 hover:bg-amber-500/10 cursor-pointer text-sm"
                @click="closeMakeupDialog"
              >
                取消
              </button>
              <button
                type="button"
                class="px-4 py-2 rounded-full border border-amber-400/60 text-amber-100 hover:bg-amber-500/15 cursor-pointer text-sm disabled:opacity-40"
                :disabled="!selectedIds.length || submitting"
                @click="handleRemoveOnly"
              >
                仅撤回选中（{{ selectedIds.length }}）
              </button>
              <button
                type="button"
                class="px-6 py-2 rounded-full font-bold bg-gradient-to-r from-[#F7D778] to-[#C99A2C] text-[#1D1404] hover:brightness-105 cursor-pointer disabled:opacity-40"
                :disabled="!selectedIds.length || submitting"
                @click="handleRemoveAndMakeup(true)"
              >
                移除勾选并立即补抽 {{ selectedIds.length }} 人
              </button>
            </div>
          </template>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.makeup-fade-enter-active,
.makeup-fade-leave-active {
    transition: opacity 0.2s ease;
}
.makeup-fade-enter-from,
.makeup-fade-leave-to {
    opacity: 0;
}
</style>
