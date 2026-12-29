<script setup lang='ts'>
import type { IPrizeConfig } from '@/types/storeType'
import { ref } from 'vue'
import defaultPrizeImage from '@/assets/images/prize-1.svg'

defineProps<{
    temporaryPrize: IPrizeConfig
    addTemporaryPrize: () => void
    deleteTemporaryPrize: () => void
}>()

const confirmClose = ref(false)
let timer: any = null

function onCloseClick(fn: () => void) {
    if (!confirmClose.value) {
        confirmClose.value = true
        clearTimeout(timer)
        timer = setTimeout(() => confirmClose.value = false, 3000)
        return
    }
    confirmClose.value = false
    clearTimeout(timer)
    fn()
}
</script>

<template>
  <div class="temp-card w-72 rounded-2xl p-3.5 mb-2" :class="{ 'current-prize': temporaryPrize.isShow }">
    <div class="text-xs text-[#E5C158] tracking-widest mb-2 flex items-center justify-between">
      <span>✦ 临时抽奖进行中</span>
      <span v-if="temporaryPrize.isAll" class="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px]">可重复</span>
    </div>
    <div class="flex items-center gap-3">
      <div class="w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-amber-500/30 bg-black/50 flex items-center justify-center">
        <ImageSync v-if="temporaryPrize.picture.url" :img-item="temporaryPrize.picture" />
        <img v-else :src="defaultPrizeImage" alt="Prize" class="w-10 h-10 object-contain">
      </div>
      <div class="min-w-0 flex-1">
        <div class="font-bold text-[#FFF3B0] truncate text-base">{{ temporaryPrize.name }}</div>
        <div class="text-xs text-[#E5C158] mt-0.5">已抽 {{ temporaryPrize.isUsedCount }}/{{ temporaryPrize.count }}</div>
        <progress
          class="gold-progress w-full h-2 mt-1.5 bg-[#2B230E]"
          :value="temporaryPrize.isUsedCount"
          :max="temporaryPrize.count"
        />
      </div>
    </div>
    <div class="flex items-center justify-between gap-2 mt-3 pt-2 border-t border-amber-500/15">
      <button
        type="button"
        class="text-xs px-2.5 py-1 rounded border border-amber-500/35 text-amber-100 hover:bg-amber-500/15 cursor-pointer"
        title="修改临时奖项名称、人数或单次个数"
        @click="addTemporaryPrize"
      >
        编辑临时奖
      </button>
      <button
        type="button"
        class="text-xs px-2.5 py-1 rounded border cursor-pointer transition-colors"
        :class="confirmClose ? 'bg-red-500/30 border-red-400 text-red-100' : 'border-amber-500/25 text-amber-200/75 hover:bg-amber-500/10'"
        title="结束临时奖并切回正式奖项（已中奖记录保留）"
        @click="onCloseClick(deleteTemporaryPrize)"
      >
        {{ confirmClose ? '再点一次确认移除' : '结束临时奖' }}
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.temp-card {
    background: linear-gradient(145deg, #2c2109, #121008);
    border: 1px solid rgba(245, 208, 97, 0.6);
    box-shadow: 0 0 22px rgba(212, 175, 55, 0.25);
}

.gold-progress {
    appearance: none;
    -webkit-appearance: none;
    border-radius: 999px;
    overflow: hidden;
}
.gold-progress::-webkit-progress-bar {
    background: rgba(212, 175, 55, 0.14);
    border-radius: 999px;
}
.gold-progress::-webkit-progress-value {
    background: linear-gradient(90deg, #B8860B, #F5D061);
    border-radius: 999px;
}
</style>
