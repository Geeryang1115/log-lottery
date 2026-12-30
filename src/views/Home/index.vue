<script setup lang='ts'>
import { BarChart3, Gift, Maximize, Minimize, MonitorPlay, Settings2, Ticket, X } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import StatsOverlay from '@/components/StatsOverlay/index.vue'
import { useMakeupDraw } from '@/hooks/useMakeupDraw'
import { useStageDisplay } from '@/hooks/useStageDisplay'
import { useStatsOverlay } from '@/hooks/useStatsOverlay'
import { useTemporaryLottery } from '@/hooks/useTemporaryLottery'
import useStore from '@/store'
import { getNextDrawCount } from '@/utils/prizeBatch'
import { isTicketExcluded } from '@/utils/ticketExclude'
import HeaderTitle from './components/HeaderTitle/index.vue'
import OptionButton from './components/OptionsButton/index.vue'
import PrizeList from './components/PrizeList/index.vue'
import StarsBackground from './components/StarsBackground/index.vue'
import { LotteryStatus } from './type'
import { useViewModel } from './useViewModel'
import 'vue-toast-notification/dist/theme-sugar.css'

const viewModel = useViewModel()
const { setDefaultPersonList, tableData, currentStatus, enterLottery, stopLottery, containerRef, startLottery, continueLottery, isInitialDone, titleFont, titleFontSyncGlobal, luckyTargets, luckyEggs, refreshCardStyles, markedUnclaimedIds, toggleUnclaimedMark, previewReplaceMarked, previewRemoveMarkedOnly, previewRedrawAll, runMakeupDrawOnStage } = viewModel
const { globalConfig, prizeConfig, personConfig } = useStore()
const router = useRouter()

const { getTopTitle: topTitle, getTextColor: textColor, getTextSize: textSize, getBackground: homeBackground, getCompanyName: companyName, getAnnualTheme: annualTheme, getTicketMode: ticketMode, getIsShowAdjustPanel: isShowAdjustPanel } = storeToRefs(globalConfig)
const { getCurrentPrize: currentPrize } = storeToRefs(prizeConfig)
const { getAllPersonList: allPersons } = storeToRefs(personConfig)

const eligiblePoolSize = computed(() => {
    if (!currentPrize.value) {
        return 0
    }
    const { excludeCodes, excludeDigits } = personConfig.excludeRules || { excludeCodes: [], excludeDigits: [] }
    if (currentPrize.value.isAll) {
        return allPersons.value.filter(p => !(p.prizeId || []).some(id => String(id) === String(currentPrize.value.id)) && !isTicketExcluded(p.uid, excludeCodes, excludeDigits)).length
    }
    return allPersons.value.filter(p => !p.isWin && !isTicketExcluded(p.uid, excludeCodes, excludeDigits)).length
})
const nextBatchCount = computed(() => getNextDrawCount(currentPrize.value, eligiblePoolSize.value, tableData.value.length || 119))
const { isFullscreen, isBigScreen, toggleFullScreenMode, toggleBigScreen, exitBigScreen, bindStageHotkeys } = useStageDisplay()

bindStageHotkeys()
const { openTempDialog } = useTemporaryLottery()
const { openStats, bindStatsHotkey } = useStatsOverlay()
bindStatsHotkey()

function goConfig() {
    router.push('/log-lottery/config')
}

const adjustExpanded = ref(true)
watch(currentStatus, (status) => {
    if (status === LotteryStatus.end) {
        adjustExpanded.value = luckyTargets.value.length <= 16
    }
})
const markedCount = computed(() => markedUnclaimedIds.value.length)
function isMarked(personId: number | string) {
    return markedUnclaimedIds.value.some(id => String(id) === String(personId))
}

const { consumeMakeup, pendingMakeup } = useMakeupDraw()

function tryConsumeMakeup() {
    if (!isInitialDone.value) {
        return
    }
    const req = consumeMakeup()
    if (req) {
        setTimeout(() => runMakeupDrawOnStage(req.prizeId, req.count), 120)
    }
}
watch(() => isInitialDone.value, () => tryConsumeMakeup())
watch(pendingMakeup, () => tryConsumeMakeup())
</script>

<template>
  <div class="relative w-screen h-screen overflow-hidden home-stage">
    <div
      data-stage-top-overlay
      class="absolute left-0 right-0 z-30 flex flex-col items-center pointer-events-none"
      :class="isBigScreen ? 'top-2' : 'top-1'"
    >
      <HeaderTitle
        :table-data="tableData"
        :text-size="textSize"
        :text-color="textColor"
        :top-title="topTitle"
        :current-prize-name="currentPrize?.name || ''"
        :company-name="companyName"
        :annual-theme="annualTheme"
        :is-big-screen="isBigScreen"
        :set-default-person-list="setDefaultPersonList"
        :is-initial-done="isInitialDone"
        :title-font="titleFont"
        :title-font-sync-global="titleFontSyncGlobal"
      />

      <!-- 中奖揭晓顶部横幅与无人认领调整条 -->
      <Transition name="reveal-banner">
        <div
          v-if="currentStatus === LotteryStatus.end"
          class="reveal-banner relative z-20 mt-2 flex flex-col items-center gap-1.5 pointer-events-none max-w-[92vw]"
        >
          <div class="reveal-banner-inner flex items-center gap-4 px-6 py-1.5 rounded-full">
            <span class="text-xs tracking-[0.3em] text-[#E5C158] uppercase">Congratulations</span>
            <span class="w-px h-4 bg-[#D4AF37]/50" />
            <span class="text-lg font-bold text-[#FFF3B0] tracking-widest">{{ currentPrize?.name }}</span>
            <span class="text-sm text-[#F5D061]">共 {{ luckyTargets.length }} 位幸运儿</span>
          </div>
          <div
            v-if="luckyEggs.length > 0"
            class="easter-egg-banner flex items-center gap-2 px-6 py-1 rounded-full text-xs max-w-3xl"
          >
            <span class="font-bold text-[#FFE082] shrink-0">✦ 趣味彩蛋</span>
            <span class="text-[#FFF3B0] break-words">
              {{ luckyEggs.slice(0, 4).map(e => `券号 ${e.code}「${e.label}」`).join(' · ')
              }}<span v-if="luckyEggs.length > 4"> · 等 {{ luckyEggs.length }} 项彩蛋</span>
            </span>
          </div>

          <!-- 无人认领 / 补抽调整条 -->
          <div v-if="isShowAdjustPanel" class="adjust-panel pointer-events-auto rounded-xl px-4 py-2">
            <div class="flex items-center justify-between gap-6 text-xs">
              <span class="text-amber-100 font-medium">
                <template v-if="luckyTargets.length">有号码没人认领？点击下方券号标记后一键补抽</template>
                <template v-else>当前预览已无可确认券号，可直接重抽本轮</template>
              </span>
              <button
                v-if="luckyTargets.length > 16"
                type="button"
                class="text-amber-300 underline cursor-pointer"
                @click="adjustExpanded = !adjustExpanded"
              >
                {{ adjustExpanded ? '收起券号' : `展开券号(${luckyTargets.length})` }}
              </button>
            </div>
            <div
              v-if="adjustExpanded && luckyTargets.length"
              class="flex flex-wrap justify-center gap-1.5 mt-1.5 max-w-4xl max-h-20 overflow-y-auto"
            >
              <button
                v-for="p in luckyTargets"
                :key="p.id"
                type="button"
                :title="`${p.name}（点击标记/取消标记无人认领）`"
                class="preview-code-chip font-mono font-bold px-2.5 py-1 rounded-md border text-sm transition-all cursor-pointer"
                :class="isMarked(p.id) ? 'chip-marked' : 'chip-normal'"
                @click="toggleUnclaimedMark(p.id)"
              >
                {{ p.uid }}<span v-if="isMarked(p.id)" class="ml-1 font-sans text-xs">无人认领</span>
              </button>
            </div>
            <div class="flex flex-wrap items-center justify-center gap-2 mt-1.5">
              <button
                type="button"
                class="px-4 py-1.5 rounded-full text-xs font-bold bg-gradient-to-r from-[#F7D778] to-[#C99A2C] text-black cursor-pointer disabled:opacity-40"
                :disabled="markedCount === 0"
                title="移除标记的无人认领券号，并从剩余券号中补抽同等数量新券号"
                @click="previewReplaceMarked"
              >
                补抽替换 (已标记 {{ markedCount }})
              </button>
              <button
                type="button"
                class="px-3.5 py-1.5 rounded-full text-xs border border-amber-500/50 text-amber-100 hover:bg-amber-500/15 cursor-pointer disabled:opacity-40"
                :disabled="markedCount === 0"
                @click="previewRemoveMarkedOnly"
              >
                仅剔除不补抽
              </button>
              <button
                type="button"
                class="px-3.5 py-1.5 rounded-full text-xs border border-amber-500/40 text-amber-200 hover:bg-amber-500/15 cursor-pointer"
                title="整批放弃当前预览并重新抽取一批新券号（尚未入库）"
                @click="previewRedrawAll"
              >
                重抽整轮
              </button>
              <span class="text-[11px] text-amber-200/60 ml-1">调好后点下方「继续」确认入库</span>
            </div>
          </div>
        </div>
      </Transition>
    </div>

    <div id="container" ref="containerRef" class="3dContainer absolute inset-0">
      <OptionButton
        :current-status="currentStatus"
        :table-data="tableData"
        :batch-count="nextBatchCount"
        :prize-used-count="currentPrize?.isUsedCount || 0"
        :prize-total-count="currentPrize?.count || 0"
        :enter-lottery="enterLottery"
        :start-lottery="startLottery"
        :stop-lottery="stopLottery"
        :continue-lottery="continueLottery"
      />
    </div>

    <StarsBackground :home-background="homeBackground" />

    <PrizeList v-if="!isBigScreen" data-stage-prize-list class="absolute left-0 top-36 z-30" />

    <!-- 大屏模式右上角极简工具条 -->
    <div v-if="isBigScreen" class="fixed right-5 top-5 z-50 flex gap-2 opacity-25 hover:opacity-100 transition-opacity duration-300">
      <button
        type="button"
        class="stage-icon-btn flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs"
        title="退出大屏模式"
        @click="exitBigScreen"
      >
        <X class="w-4 h-4" /> 退出大屏
      </button>
    </div>

    <!-- 常规顶部右侧舞台控制栏 -->
    <div v-else class="fixed right-4 top-4 z-50 flex flex-wrap justify-end items-center gap-1.5 max-w-[600px] stage-toolbar">
      <button
        type="button"
        class="stage-icon-btn flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs disabled:opacity-40"
        :disabled="currentStatus === LotteryStatus.running"
        title="新增或编辑临时抽奖"
        @click="openTempDialog"
      >
        <Gift class="w-4 h-4" />
        <span>临时抽奖</span>
      </button>
      <button
        type="button"
        class="stage-icon-btn flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs"
        title="查看实时统计大屏 (快捷键 S)"
        @click="openStats"
      >
        <BarChart3 class="w-4 h-4" />
        <span>统计</span>
      </button>
      <button
        type="button"
        class="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs"
        :class="ticketMode ? 'stage-icon-btn ticket-mode-active' : 'stage-icon-btn'"
        title="切换按抽奖券数字编码显示 / 按姓名显示"
        @click="globalConfig.setTicketMode(!ticketMode); refreshCardStyles()"
      >
        <Ticket class="w-4 h-4" />
        <span>{{ ticketMode ? '券号模式' : '姓名模式' }}</span>
      </button>
      <button
        type="button"
        class="stage-icon-btn flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs"
        title="切换浏览器全屏 (快捷键 F)"
        @click="toggleFullScreenMode"
      >
        <Minimize v-if="isFullscreen" class="w-4 h-4" />
        <Maximize v-else class="w-4 h-4" />
        <span>{{ isFullscreen ? '退出全屏' : '全屏' }}</span>
      </button>
      <button
        type="button"
        class="stage-icon-btn flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs"
        title="进入全屏大屏展示模式 (快捷键 B)"
        @click="toggleBigScreen"
      >
        <MonitorPlay class="w-4 h-4" />
        <span>大屏模式</span>
      </button>
      <button
        type="button"
        class="stage-icon-btn p-2 rounded-lg"
        title="后台配置（人员 / 奖项 / 界面 / 数据备份）"
        @click="goConfig"
      >
        <Settings2 class="w-4 h-4" />
      </button>
    </div>

    <StatsOverlay />
  </div>
</template>

<style scoped lang="scss">
.home-stage {
    isolation: isolate;
}

.adjust-panel {
    background: rgba(16, 13, 6, 0.88);
    border: 1px solid rgba(212, 175, 55, 0.38);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
}

.chip-normal {
    background: rgba(38, 30, 10, 0.9);
    border-color: rgba(212, 175, 55, 0.45);
    color: #FFF3B0;

    &:hover {
        border-color: #F5D061;
        background: rgba(80, 58, 14, 0.9);
    }
}

.chip-marked {
    background: rgba(90, 20, 20, 0.85);
    border-color: rgba(248, 113, 113, 0.85);
    color: #FCA5A5;
    text-decoration: line-through;
}

.stage-icon-btn,
.stage-pill-btn {
    background: rgba(16, 14, 8, 0.82);
    color: #F5D061;
    border: 1px solid rgba(212, 175, 55, 0.38);
    backdrop-filter: blur(8px);
    transition: all 0.2s ease;

    &:hover {
        background: rgba(58, 44, 12, 0.9);
        border-color: rgba(245, 208, 97, 0.85);
        box-shadow: 0 0 16px rgba(212, 175, 55, 0.3);
    }
}

.stage-pill-btn {
    border-color: rgba(212, 175, 55, 0.65);
}

.ticket-mode-active {
    background: linear-gradient(135deg, rgba(120, 88, 18, 0.95), rgba(52, 38, 8, 0.95));
    color: #FFF3B0;
    border-color: rgba(245, 208, 97, 0.95);
    box-shadow: 0 0 16px rgba(212, 175, 55, 0.35);
}

.easter-egg-banner {
    background: linear-gradient(90deg, rgba(66, 44, 6, 0.92), rgba(30, 20, 4, 0.94));
    border: 1px dashed rgba(255, 224, 130, 0.75);
    box-shadow: 0 0 24px rgba(255, 200, 60, 0.35);
    animation: lucky-frame-pulse 1.4s ease-in-out infinite;
}

.reveal-banner-inner {
    background: linear-gradient(135deg, rgba(36, 27, 8, 0.94), rgba(14, 12, 6, 0.95));
    border: 1px solid rgba(245, 208, 97, 0.65);
    box-shadow: 0 0 32px rgba(212, 175, 55, 0.35), inset 0 0 18px rgba(212, 175, 55, 0.16);
}

.reveal-banner-enter-active {
    animation: banner-pop-in 0.6s cubic-bezier(0.16, 1, 0.3, 1) both;
}

.reveal-banner-leave-active {
    transition: opacity 0.25s ease, transform 0.25s ease;
    opacity: 0;
}

@keyframes banner-pop-in {
    0% {
        opacity: 0;
        transform: translateY(-16px) scale(0.9);
    }
    100% {
        opacity: 1;
        transform: translateY(0) scale(1);
    }
}
</style>
