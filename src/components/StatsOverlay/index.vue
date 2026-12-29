<script setup lang='ts'>
import { BarChart3, X } from 'lucide-vue-next'
import StatsPanel from '@/components/StatsPanel/index.vue'
import { useModalKeyGuard } from '@/hooks/useModalKeyGuard'
import { useStatsOverlay } from '@/hooks/useStatsOverlay'

const { isStatsOpen, closeStats } = useStatsOverlay()
useModalKeyGuard(isStatsOpen, closeStats)
</script>

<template>
  <Teleport to="body">
    <Transition name="stats-fade">
      <div
        v-if="isStatsOpen"
        class="fixed inset-0 z-[10000] bg-black/85 backdrop-blur-md flex flex-col"
        @click.self="closeStats"
      >
        <div class="w-full h-full flex flex-col bg-gradient-to-b from-[#100d06] via-[#0b0a05] to-[#080705]">
          <div class="flex items-center justify-between px-8 py-4 border-b border-amber-500/25 bg-black/40 shrink-0">
            <div class="flex items-center gap-3">
              <BarChart3 class="w-6 h-6 text-[#F5D061]" />
              <h2 class="text-xl font-bold text-[#FFF3B0] tracking-widest">抽奖实时统计大屏</h2>
              <span class="text-xs text-amber-200/55 ml-2">数据本地实时更新 · 按 ESC 关闭</span>
            </div>
            <button
              type="button"
              class="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-amber-500/40 text-amber-200 hover:bg-amber-500/15 cursor-pointer text-sm"
              @click="closeStats"
            >
              <X class="w-4 h-4" /> 关闭统计
            </button>
          </div>
          <div class="flex-1 overflow-y-auto px-8 py-5">
            <StatsPanel :show-batch-list="true" />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.stats-fade-enter-active,
.stats-fade-leave-active {
    transition: opacity 0.2s ease;
}
.stats-fade-enter-from,
.stats-fade-leave-to {
    opacity: 0;
}
</style>
