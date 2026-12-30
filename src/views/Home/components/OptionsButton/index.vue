<script setup lang='ts'>
import { toRefs } from 'vue'
import { useI18n } from 'vue-i18n'
import { LotteryStatus } from '@/views/Home/type'

interface Props {
    currentStatus: LotteryStatus
    tableData: any[]
    batchCount?: number
    prizeUsedCount?: number
    prizeTotalCount?: number
    enterLottery: () => void
    startLottery: () => void
    stopLottery: () => void
    continueLottery: () => void
}
const props = withDefaults(defineProps<Props>(), {
    batchCount: undefined,
    prizeUsedCount: 0,
    prizeTotalCount: 0,
})

const { currentStatus, tableData, batchCount, prizeUsedCount, prizeTotalCount, enterLottery, startLottery, stopLottery, continueLottery } = toRefs(props)
const { t } = useI18n()
</script>

<template>
  <div id="menu" class="stage-menu">
    <div v-if="batchCount !== undefined" class="batch-count-pill">
      <span>本轮抽取 <strong>{{ batchCount }}</strong> 人</span>
      <span class="batch-sep" />
      <span class="batch-progress">已抽 {{ prizeUsedCount }}/{{ prizeTotalCount }}</span>
    </div>
    <div v-if="tableData.length > 0 && currentStatus !== LotteryStatus.end" class="stage-hint">
      <span v-if="currentStatus === LotteryStatus.init">点击按钮或按空格键 · 进入抽奖准备</span>
      <span v-else-if="currentStatus === LotteryStatus.ready">球体已就绪 · 按空格键开始滚动</span>
      <span v-else-if="currentStatus === LotteryStatus.running">幸运转动中 · 按空格键揭晓中奖名单</span>
      <span v-else-if="currentStatus === LotteryStatus.end">中奖结果预览 · 确认后计入中奖记录</span>
    </div>

    <button v-if="currentStatus === LotteryStatus.init && tableData.length > 0" class="gold-stage-btn gold-stage-btn-primary" @click="enterLottery">
      {{ t('button.enterLottery') }}
    </button>

    <button v-if="currentStatus === LotteryStatus.ready" class="gold-stage-btn gold-stage-btn-primary" @click="startLottery">
      <strong>{{ t('button.start') }}</strong>
    </button>

    <button v-if="currentStatus === LotteryStatus.running" class="gold-stage-btn gold-stage-btn-running" @click="stopLottery">
      {{ t('button.selectLucky') }}
    </button>

    <div v-if="currentStatus === LotteryStatus.end" class="flex justify-center">
      <button class="gold-stage-btn gold-stage-btn-primary" @click="continueLottery">
        {{ t('button.continue') }}
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.stage-menu {
    position: absolute;
    z-index: 100;
    width: 100%;
    bottom: 26px;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
}

.batch-count-pill {
    margin-bottom: 8px;
    display: inline-flex;
    align-items: center;
    gap: 12px;
    padding: 5px 20px;
    border-radius: 999px;
    font-size: 15px;
    letter-spacing: 1px;
    color: #F5D061;
    background: rgba(16, 13, 6, 0.88);
    border: 1px solid rgba(212, 175, 55, 0.45);
    box-shadow: 0 4px 18px rgba(0, 0, 0, 0.45);

    strong {
        font-size: 20px;
        font-weight: 800;
        color: #FFF3B0;
        margin: 0 2px;
    }
}

.batch-sep {
    width: 1px;
    height: 13px;
    background: rgba(212, 175, 55, 0.4);
}

.batch-progress {
    font-size: 13px;
    color: rgba(229, 200, 102, 0.88);
}

.stage-hint {
    margin-bottom: 14px;
    padding: 4px 18px;
    border-radius: 999px;
    font-size: 13px;
    letter-spacing: 2px;
    color: rgba(245, 208, 97, 0.85);
    background: rgba(10, 9, 5, 0.62);
    border: 1px solid rgba(212, 175, 55, 0.22);
}

.gold-stage-btn {
    cursor: pointer;
    min-width: 220px;
    height: 58px;
    padding: 0 40px;
    border-radius: 999px;
    font-size: 21px;
    font-weight: 700;
    letter-spacing: 5px;
    transition: transform 0.25s ease, box-shadow 0.25s ease, background 0.25s ease;
    display: inline-flex;
    align-items: center;
    justify-content: center;
}

.gold-stage-btn-primary {
    color: #231805;
    border: 1px solid #FFF0B3;
    background: linear-gradient(135deg, #FFF0B3 0%, #E5C158 35%, #C89B27 75%, #F5D061 100%);
    background-size: 200% 200%;
    box-shadow: 0 0 26px rgba(212, 175, 55, 0.48), 0 8px 28px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.7);
    animation: gold-btn-breathe 2.4s ease-in-out infinite;

    &:hover {
        transform: translateY(-2px) scale(1.04);
        box-shadow: 0 0 40px rgba(245, 208, 97, 0.72), 0 10px 32px rgba(0, 0, 0, 0.65);
    }

    &:active {
        transform: scale(0.98);
    }
}

.gold-stage-btn-running {
    color: #FFF3B0;
    border: 1px solid rgba(245, 208, 97, 0.85);
    background: linear-gradient(135deg, rgba(70, 50, 10, 0.92), rgba(26, 20, 6, 0.95));
    box-shadow: 0 0 32px rgba(212, 175, 55, 0.55), inset 0 0 18px rgba(212, 175, 55, 0.28);
    animation: gold-btn-breathe 1.4s ease-in-out infinite;

    &:hover {
        transform: translateY(-2px) scale(1.04);
    }
}

@keyframes gold-btn-breathe {
    0%, 100% {
        filter: brightness(1);
    }
    50% {
        filter: brightness(1.12);
    }
}
</style>
