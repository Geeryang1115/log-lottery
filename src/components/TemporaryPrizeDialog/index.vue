<script setup lang='ts'>
import { computed, watch } from 'vue'
import { X } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { useModalKeyGuard } from '@/hooks/useModalKeyGuard'
import { useTemporaryLottery } from '@/hooks/useTemporaryLottery'
import useStore from '@/store'

const { globalConfig } = useStore()
const { getImageList: imageList } = storeToRefs(globalConfig)

const {
    isTempDialogOpen,
    tempDraft,
    batchSize,
    batchSizeTouched,
    isEditingExisting,
    errorMessage,
    closeTempDialog,
    submitTempDialog,
    getTempEligiblePool,
} = useTemporaryLottery()

useModalKeyGuard(isTempDialogOpen, closeTempDialog)

const segmentsPreview = computed(() => {
    const total = Math.max(0, Math.floor(Number(tempDraft.value.count) || 0))
    const b = Math.max(1, Math.floor(Number(batchSize.value) || 1))
    if (!total) {
        return ''
    }
    const parts: number[] = []
    for (let remain = total; remain > 0; remain -= b) {
        parts.push(Math.min(b, remain))
    }
    const shown = parts.slice(0, 10).join(' + ')
    return parts.length > 10 ? `${shown} ...（共 ${parts.length} 次）` : `${shown}（共 ${parts.length} 次）`
})

const eligiblePool = computed(() => getTempEligiblePool(tempDraft.value))
const remainingNeed = computed(() => Math.max(0, (Number(tempDraft.value.count) || 0) - (Number(tempDraft.value.isUsedCount) || 0)))

watch(() => tempDraft.value.count, (val) => {
    if (!batchSizeTouched.value) {
        const n = Number(val)
        batchSize.value = Number.isFinite(n) && n > 0 ? Math.floor(n) : 1
    }
})

function setPresetBatch(n: number) {
    batchSizeTouched.value = true
    batchSize.value = n === 0 ? (Number(tempDraft.value.count) || 1) : n
}

function setPicture(picId: string) {
    if (!picId) {
        tempDraft.value.picture = { id: '', name: '', url: '' }
        return
    }
    const found = imageList.value.find(i => i.id === picId)
    if (found) {
        tempDraft.value.picture = { ...found }
    }
}

const selectedPictureId = computed({
    get: () => tempDraft.value.picture?.id || '',
    set: setPicture,
})
</script>

<template>
  <Teleport to="body">
    <Transition name="temp-modal">
      <div
        v-if="isTempDialogOpen"
        class="fixed inset-0 z-[10000] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        @click.self="closeTempDialog"
      >
        <div class="temp-dialog-box w-full max-w-xl rounded-2xl bg-[#14110A] border border-[#D4AF37]/55 text-[#F5D061] shadow-2xl p-6">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-xl font-bold text-[#FFF3B0] tracking-wider">
              {{ isEditingExisting ? '编辑当前临时抽奖' : '新增临时抽奖' }}
            </h3>
            <button type="button" class="p-1.5 rounded-lg hover:bg-amber-500/15 cursor-pointer" @click="closeTempDialog">
              <X class="w-5 h-5" />
            </button>
          </div>

          <p class="text-xs text-amber-100/70 mb-4 leading-relaxed">
            临时奖不占用正式奖项名额，确认后立即切换为当前抽取奖项。确认结果计入中奖记录并支持撤销，点「取消」不会修改任何数据。
          </p>

          <div class="space-y-4">
            <label class="block">
              <span class="block text-sm mb-1.5 text-amber-100/90">临时奖项名称</span>
              <input
                v-model="tempDraft.name"
                type="text"
                placeholder="例如：加抽红包奖、嘉宾惊喜奖"
                class="w-full rounded-lg bg-black/50 border border-[#D4AF37]/40 px-3 py-2.5 text-amber-50 focus:outline-none focus:border-[#F5D061]"
              >
            </label>

            <div class="grid grid-cols-2 gap-4">
              <label class="block">
                <span class="block text-sm mb-1.5 text-amber-100/90">总抽奖人数</span>
                <input
                  v-model.number="tempDraft.count"
                  type="number"
                  min="1"
                  class="w-full rounded-lg bg-black/50 border border-[#D4AF37]/40 px-3 py-2 text-lg font-bold text-amber-50 focus:outline-none focus:border-[#F5D061]"
                >
                <span v-if="tempDraft.isUsedCount > 0" class="text-xs text-amber-200/70 mt-1 block">已抽 {{ tempDraft.isUsedCount }} 人，增加人数可继续加抽</span>
              </label>
              <label class="block">
                <span class="block text-sm mb-1.5 text-amber-100/90">单次抽取个数</span>
                <input
                  v-model.number="batchSize"
                  type="number"
                  min="1"
                  @input="batchSizeTouched = true"
                  class="w-full rounded-lg bg-black/50 border border-[#D4AF37]/40 px-3 py-2 text-lg font-bold text-amber-50 focus:outline-none focus:border-[#F5D061]"
                >
                <div class="flex flex-wrap gap-1.5 mt-1.5">
                  <button type="button" class="px-2 py-0.5 text-xs rounded border border-amber-500/30 hover:bg-amber-500/20" @click="setPresetBatch(1)">1个</button>
                  <button type="button" class="px-2 py-0.5 text-xs rounded border border-amber-500/30 hover:bg-amber-500/20" @click="setPresetBatch(5)">5个</button>
                  <button type="button" class="px-2 py-0.5 text-xs rounded border border-amber-500/30 hover:bg-amber-500/20" @click="setPresetBatch(10)">10个</button>
                  <button type="button" class="px-2 py-0.5 text-xs rounded border border-amber-500/30 hover:bg-amber-500/20" @click="setPresetBatch(0)">全抽</button>
                </div>
              </label>
            </div>

            <div class="text-xs text-amber-200/80 bg-black/35 rounded-lg px-3 py-2 border border-amber-500/15">
              分批计划：{{ segmentsPreview }}
            </div>

            <label class="flex items-start gap-3 cursor-pointer">
              <input v-model="tempDraft.isAll" type="checkbox" class="mt-1 checkbox checkbox-warning checkbox-sm">
              <span class="text-sm leading-snug">
                <span class="font-semibold text-amber-100">允许与既往中奖重复（可重复）</span>
                <span class="block text-xs text-amber-200/65 mt-0.5">
                  勾选：中过正式奖的人也参与，但本临时奖每人只中一次；不勾选（默认）：仅限从未中过奖的券号参与
                </span>
              </span>
            </label>

            <div class="flex items-center justify-between text-xs rounded-lg px-3 py-2 border border-amber-500/20 bg-amber-950/30">
              <span>当前规则下可参与池：{{ eligiblePool }} 个券号</span>
              <span>本次还需抽：{{ remainingNeed }} 人</span>
            </div>

            <label class="block">
              <span class="block text-sm mb-1.5 text-amber-100/90">奖项图片（可选）</span>
              <select
                v-model="selectedPictureId"
                class="w-full rounded-lg bg-black/50 border border-[#D4AF37]/40 px-3 py-2 text-amber-50"
              >
                <option value="">默认图标</option>
                <option v-for="item in imageList" :key="item.id" :value="item.id">{{ item.name }}</option>
              </select>
            </label>

            <p v-if="errorMessage" class="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
              {{ errorMessage }}
            </p>
          </div>

          <div class="mt-6 flex justify-end gap-3">
            <button
              type="button"
              class="px-5 py-2 rounded-full border border-amber-500/40 text-amber-200 hover:bg-amber-500/10 cursor-pointer"
              @click="closeTempDialog"
            >
              取消
            </button>
            <button
              type="button"
              class="px-6 py-2 rounded-full font-bold bg-gradient-to-r from-[#F7D778] to-[#C99A2C] text-[#1D1404] hover:brightness-105 cursor-pointer shadow-lg shadow-amber-500/20"
              @click="submitTempDialog"
            >
              确认并开启临时奖
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.temp-modal-enter-active,
.temp-modal-leave-active {
    transition: opacity 0.2s ease;
}
.temp-modal-enter-from,
.temp-modal-leave-to {
    opacity: 0;
}
</style>
