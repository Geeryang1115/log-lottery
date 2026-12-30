<script setup lang='ts'>
import { computed, ref } from 'vue'
import { Download, Search, X } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { useToast } from 'vue-toast-notification'
import UndoBatchButton from '@/components/UndoBatchButton/index.vue'
import { useMakeupDraw } from '@/hooks/useMakeupDraw'
import useStore from '@/store'
import { useLotteryRecordStore } from '@/store/lotteryRecord'
import { computeLotteryStats, exportStatsExcel, findTicketsByCode } from '@/utils/stats'

withDefaults(defineProps<{
    showBatchList?: boolean
}>(), {
    showBatchList: true,
})

const { personConfig, prizeConfig } = useStore()
const { getAllPersonList: allPersons } = storeToRefs(personConfig)
const { getPrizeConfig: prizeList, getTemporaryPrize: temporaryPrize } = storeToRefs(prizeConfig)
const recordStore = useLotteryRecordStore()
const toast = useToast()
const { openMakeupDialog } = useMakeupDraw()

const stats = computed(() => computeLotteryStats(
    allPersons.value,
    prizeList.value,
    temporaryPrize.value,
    recordStore.records,
    personConfig.excludeRules,
))

const query = ref('')
const matchedTickets = computed(() => findTicketsByCode(allPersons.value, query.value))

const recentBatches = computed(() => recordStore.records.slice(0, 12))

const kpiCards = computed(() => {
    const s = stats.value.summary
    return [
        { label: '券号总数', value: s.totalTickets, sub: '当前奖池全部券号' },
        { label: '已中奖券号', value: s.wonTickets, sub: `累计中奖 ${s.totalWinTimes} 人次`, highlight: true },
        { label: '未中奖券号', value: s.unwonTickets, sub: '从未中过奖的剩余券号' },
        { label: '中奖率', value: `${s.winRate}%`, sub: `已中奖券号 / 券号总数` },
        { label: '有效抽奖批次', value: s.activeBatches, sub: `已撤销 ${s.revokedBatches} 批` },
        { label: '最近确认时间', value: s.lastDrawTime === '—' ? '暂无' : s.lastDrawTime.slice(11), sub: s.lastDrawTime === '—' ? '尚未确认抽奖' : s.lastDrawTime.slice(0, 10) },
    ]
})

function statusText(row: { status: string }) {
    switch (row.status) {
        case 'done': return '已抽完'
        case 'running': return '进行中'
        case 'notStarted': return '未开始'
        default: return '历史临时奖'
    }
}

function statusBadgeClass(status: string) {
    switch (status) {
        case 'done': return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
        case 'running': return 'bg-amber-500/20 text-amber-200 border-amber-400/50'
        case 'notStarted': return 'bg-slate-500/15 text-slate-300 border-slate-400/25'
        default: return 'bg-amber-700/15 text-amber-300/80 border-amber-600/25'
    }
}

function handleExport() {
    if (!allPersons.value.length) {
        toast.open({ message: '当前暂无人员/券号数据，请先导入或生成券号名单', type: 'warning', position: 'top-right' })
        return
    }
    exportStatsExcel(stats.value, allPersons.value, personConfig.excludeRules)
    toast.open({ message: '统计报表 Excel 已导出（含概览、奖项统计、中奖明细、未中奖券号 4 个工作表）', type: 'success', position: 'top-right' })
}
</script>

<template>
  <div class="stats-panel text-[#F5D061]">
    <!-- KPI 指标卡 -->
    <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
      <div
        v-for="card in kpiCards" :key="card.label"
        class="rounded-xl border border-amber-500/25 bg-gradient-to-b from-[#211a0b]/95 to-[#110e07]/95 p-3.5 shadow"
      >
        <div class="text-xs text-amber-200/75">{{ card.label }}</div>
        <div class="text-2xl font-extrabold mt-1" :class="card.highlight ? 'text-[#FFF3B0]' : 'text-[#F5D061]'">
          {{ card.value }}
        </div>
        <div class="text-[11px] text-amber-200/55 mt-1">{{ card.sub }}</div>
      </div>
    </div>

    <!-- 操作栏：券号核验 + 导出 -->
    <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2 rounded-lg border border-amber-500/35 bg-black/45 px-3 py-1.5 flex-1 min-w-64 max-w-md">
        <Search class="w-4 h-4 text-amber-300 shrink-0" />
        <input
          v-model="query"
          type="text"
          placeholder="券号核验：输入券号查询是否中奖、中了什么奖"
          class="bg-transparent text-sm text-amber-50 placeholder:text-amber-200/40 focus:outline-none w-full"
        >
        <button v-if="query" type="button" class="text-amber-300 hover:text-white" @click="query = ''">
          <X class="w-4 h-4" />
        </button>
      </div>
      <button
        type="button"
        class="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold bg-gradient-to-r from-[#F7D778] to-[#C99A2C] text-[#1D1404] hover:brightness-105 cursor-pointer"
        @click="handleExport"
      >
        <Download class="w-4 h-4" />
        导出统计报表 Excel
      </button>
    </div>

    <!-- 券号核验结果 -->
    <div v-if="query.trim()" class="mt-3 rounded-xl border border-amber-500/30 bg-black/40 p-3">
      <div class="text-xs text-amber-200/80 mb-2">券号「{{ query }}」核验结果：匹配 {{ matchedTickets.length }} 条（最多显示 60 条）</div>
      <div v-if="matchedTickets.length" class="overflow-x-auto max-h-64 overflow-y-auto">
        <table class="stats-table w-full text-sm">
          <thead>
            <tr><th>券号</th><th>系统附名/姓名</th><th>中奖状态</th><th>中奖奖项</th><th>中奖时间</th></tr>
          </thead>
          <tbody>
            <tr v-for="p in matchedTickets" :key="p.id">
              <td class="font-mono font-bold text-[#FFF3B0] text-base">{{ p.uid }}</td>
              <td>{{ p.name }}</td>
              <td>
                <span
                  class="inline-block px-2 py-0.5 rounded text-xs border"
                  :class="p.isWin ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-slate-500/15 text-slate-300 border-slate-500/30'"
                >{{ p.isWin ? '已中奖' : '未中奖' }}</span>
              </td>
              <td>{{ (p.prizeName || []).join('、') || '—' }}</td>
              <td class="text-xs opacity-80">{{ (p.prizeTime || []).join('；') || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else class="text-sm text-amber-200/60 py-2">未找到该券号，请核对输入或确认是否已导入对应名单。</p>
    </div>

    <!-- 奖项进度统计 -->
    <div class="mt-4 rounded-xl border border-amber-500/25 bg-[#131008]/90 p-4">
      <div class="flex items-center justify-between mb-3">
        <h4 class="font-bold text-[#FFF3B0]">奖项进度与剩余券号池</h4>
        <span class="text-xs text-amber-200/60">已中奖券号占比：{{ stats.summary.winRate }}%</span>
      </div>
      <div class="w-full h-2 rounded-full bg-amber-500/15 overflow-hidden mb-4">
        <div class="h-full bg-gradient-to-r from-[#B8860B] to-[#F5D061] transition-all duration-500" :style="{ width: `${stats.summary.winRate}%` }" />
      </div>

      <div class="overflow-x-auto">
        <table class="stats-table w-full text-sm">
          <thead>
            <tr>
              <th>奖项名称</th>
              <th>名额</th>
              <th>已抽人次</th>
              <th>剩余名额</th>
              <th class="min-w-36">完成进度</th>
              <th>抽取方式</th>
              <th>当前可参与券号</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody v-if="stats.prizeRows.length">
            <tr v-for="row in stats.prizeRows" :key="row.key">
              <td>
                <span class="font-semibold text-amber-50">{{ row.name }}</span>
                <span v-if="row.isTemp" class="ml-2 inline-block px-1.5 py-0.5 rounded text-[10px] border border-amber-400/40 text-amber-200">临时</span>
              </td>
              <td>{{ row.status === 'history' ? '—' : row.totalCount }}</td>
              <td class="font-bold text-[#FFF3B0]">{{ row.usedCount }}</td>
              <td>{{ row.remainCount }}</td>
              <td>
                <div class="flex items-center gap-2">
                  <div class="w-20 h-1.5 rounded-full bg-amber-500/15 overflow-hidden">
                    <div class="h-full bg-gradient-to-r from-[#C99A2C] to-[#F5D061]" :style="{ width: `${row.progress}%` }" />
                  </div>
                  <span class="text-xs">{{ row.progress }}%</span>
                </div>
              </td>
              <td class="text-xs text-amber-100/80">{{ row.batchesDesc }}</td>
              <td>
                <template v-if="row.status !== 'history'">
                  <span>{{ row.eligibleRemaining }}</span>
                  <span v-if="!row.poolEnough" class="ml-1.5 inline-block px-1.5 py-0.5 rounded text-[10px] bg-red-500/20 text-red-300 border border-red-500/40">券号不足</span>
                </template>
                <span v-else class="opacity-40">—</span>
              </td>
              <td>
                <span class="inline-block px-2 py-0.5 rounded text-xs border" :class="statusBadgeClass(row.status)">
                  {{ statusText(row) }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="mt-2 text-[11px] text-amber-200/50">
        注：「可重复」勾选的奖项按未中过本奖项的券号计算可参与池，未勾选的按从未中过任何奖项的券号计算；出现「券号不足」提示时建议勾选可重复或缩减名额。
      </p>
    </div>

    <!-- 最近批次明细 -->
    <div v-if="showBatchList" class="mt-4 rounded-xl border border-amber-500/25 bg-[#131008]/90 p-4">
      <h4 class="font-bold text-[#FFF3B0] mb-3">最近确认批次（券号明细）</h4>
      <div v-if="recentBatches.length" class="space-y-2">
        <div
          v-for="rec in recentBatches" :key="rec.id"
          class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/15 bg-black/30 px-3.5 py-2.5"
          :class="{ 'opacity-50': rec.revoked }"
        >
          <div class="flex items-center gap-3 text-xs shrink-0">
            <span class="text-amber-200/70">{{ rec.time.slice(5) }}</span>
            <span class="font-bold text-amber-100 text-sm">{{ rec.prizeName }}</span>
            <span class="text-amber-200/80">{{ rec.winners.length }} 人</span>
            <span v-if="rec.revoked" class="px-1.5 py-0.5 rounded bg-slate-600/40 text-slate-200">已撤销</span>
          </div>
          <div class="flex items-center gap-3 flex-1 justify-end min-w-0">
            <div class="font-mono text-sm text-[#FFF3B0] tracking-wider break-words text-right max-w-2xl">
              {{ rec.winners.slice(0, 20).map(w => w.uid).join('  ') }}{{ rec.winners.length > 20 ? ` ...共${rec.winners.length}人` : '' }}
            </div>
            <button
              v-if="!rec.revoked"
              type="button"
              class="shrink-0 px-2.5 py-1 rounded text-xs border border-amber-400/70 text-[#FFF3B0] bg-amber-500/15 hover:bg-amber-500/25 cursor-pointer"
              title="勾选无人认领的券号进行撤回或补抽换人"
              @click="openMakeupDialog(rec.id)"
            >
              补抽/换人
            </button>
            <UndoBatchButton
              v-if="!rec.revoked"
              :record="rec"
              label="撤销"
              button-class="shrink-0 px-2.5 py-1 rounded text-xs border border-amber-500/40 text-amber-200 hover:bg-amber-500/15"
            />
          </div>
        </div>
      </div>
      <p v-else class="text-sm text-amber-200/50">暂无确认抽奖批次记录</p>
    </div>
  </div>
</template>

<style scoped lang="scss">
.stats-table {
    border-collapse: collapse;
    th, td {
        padding: 9px 10px;
        text-align: left;
        border-bottom: 1px solid rgba(212, 175, 55, 0.12);
        white-space: nowrap;
    }
    th {
        font-size: 12px;
        font-weight: 500;
        color: rgba(245, 208, 97, 0.7);
        background: rgba(212, 175, 55, 0.06);
    }
    tbody tr:hover {
        background: rgba(212, 175, 55, 0.05);
    }
}
</style>
