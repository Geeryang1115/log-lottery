<script setup lang='ts'>
import { Download, RotateCcw, Search, X } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'
import PageHeader from '@/components/PageHeader/index.vue'
import UndoBatchButton from '@/components/UndoBatchButton/index.vue'
import { useViewModel } from './useViewModel'

const { t } = useI18n()
const vm = useViewModel()
const {
    keyword,
    selectedPrizeId,
    selectedDate,
    sortBy,
    viewMode,
    pageSize,
    pageSizes,
    currentPage,
    safeCurrentPage,
    totalPages,
    totalCount,
    uniqueWinnerCount,
    pageRangeStart,
    pageRangeEnd,
    prizeOptions,
    dateOptions,
    allRecords,
    pagedRecords,
    pagedSummaryRows,
    hasActiveFilter,
    resetFilters,
    goPage,
    revokeDialogRef,
    revokeTarget,
    revoking,
    requestRevokeRecord,
    requestRevokeLatestForPerson,
    confirmRevokeRecord,
    exportFiltered,
} = vm
</script>

<template>
  <div class="w-full pr-16 pl-4 pb-12">
    <PageHeader :title="t('viewTitle.winnerManagement')">
      <template #buttons>
        <div class="flex flex-wrap items-center gap-3">
          <UndoBatchButton
            label="撤销上一批抽奖"
            button-class="btn btn-sm btn-warning"
          />
          <button type="button" class="btn btn-sm btn-primary" @click="exportFiltered">
            <Download class="w-4 h-4 mr-1 inline-block" /> 导出筛选结果 Excel
          </button>
        </div>
      </template>
    </PageHeader>

    <!-- 查询筛选区 -->
    <div class="rounded-xl border border-[#D4AF37]/30 bg-[#131008] p-4 mt-2 text-[#F5D061] shadow-lg">
      <div class="flex flex-wrap items-center gap-3">
        <!-- 关键字搜索 -->
        <div class="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-black/45 px-3 py-1.5 flex-1 min-w-60 max-w-sm">
          <Search class="w-4 h-4 text-amber-300 shrink-0" />
          <input
            v-model="keyword"
            type="text"
            placeholder="搜索券号、姓名/附名、部门、称号或奖项名..."
            class="bg-transparent text-sm text-amber-50 placeholder:text-amber-200/40 focus:outline-none w-full"
          >
          <button v-if="keyword" type="button" class="text-amber-300 hover:text-white cursor-pointer" @click="keyword = ''">
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- 奖项筛选 -->
        <select
          v-model="selectedPrizeId"
          class="rounded-lg border border-amber-500/40 bg-black/50 text-amber-100 text-sm px-3 py-2 focus:outline-none focus:border-amber-300"
        >
          <option value="ALL">全部奖项（共 {{ allRecords.length }} 人次）</option>
          <option v-for="opt in prizeOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>

        <!-- 日期筛选 -->
        <select
          v-model="selectedDate"
          class="rounded-lg border border-amber-500/40 bg-black/50 text-amber-100 text-sm px-3 py-2 focus:outline-none focus:border-amber-300"
        >
          <option value="">全部中奖日期</option>
          <option v-for="d in dateOptions" :key="d.value" :value="d.value">{{ d.value }}（{{ d.count }} 人次）</option>
        </select>

        <!-- 排序 -->
        <select
          v-model="sortBy"
          class="rounded-lg border border-amber-500/40 bg-black/50 text-amber-100 text-sm px-3 py-2 focus:outline-none focus:border-amber-300"
        >
          <option value="timeDesc">按中奖时间倒序（最新在前）</option>
          <option value="timeAsc">按中奖时间正序（最早在前）</option>
          <option value="codeAsc">按券号数字从小到大</option>
        </select>

        <!-- 视图切换 -->
        <div class="flex rounded-lg overflow-hidden border border-amber-500/40 text-sm">
          <button
            type="button"
            class="px-3.5 py-2 cursor-pointer transition-colors"
            :class="viewMode === 'record' ? 'bg-gradient-to-r from-[#F7D778] to-[#C99A2C] text-[#1D1404] font-bold' : 'bg-black/50 text-amber-200'"
            @click="viewMode = 'record'"
          >
            中奖明细
          </button>
          <button
            type="button"
            class="px-3.5 py-2 cursor-pointer transition-colors"
            :class="viewMode === 'person' ? 'bg-gradient-to-r from-[#F7D778] to-[#C99A2C] text-[#1D1404] font-bold' : 'bg-black/50 text-amber-200'"
            @click="viewMode = 'person'"
          >
            按人/券号汇总
          </button>
        </div>

        <button
          v-if="hasActiveFilter"
          type="button"
          class="flex items-center gap-1 text-xs px-3 py-2 rounded-lg border border-amber-500/35 text-amber-200 hover:bg-amber-500/15 cursor-pointer"
          @click="resetFilters"
        >
          <RotateCcw class="w-3.5 h-3.5" /> 重置筛选
        </button>
      </div>

      <!-- 结果摘要 -->
      <div class="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-amber-500/15 text-xs text-amber-200/80">
        <div>
          当前筛选出 <span class="font-bold text-[#FFF3B0] text-sm">{{ totalCount }}</span> 条中奖记录，
          涉及 <span class="font-bold text-[#FFF3B0] text-sm">{{ uniqueWinnerCount }}</span> 个独立中奖券号/人员
          <span v-if="keyword.trim()">（关键词「{{ keyword }}」）</span>
        </div>
        <div>当前显示第 {{ pageRangeStart }}~{{ pageRangeEnd }} 条 · 共 {{ totalPages }} 页</div>
      </div>
    </div>

    <!-- 中奖明细视图 -->
    <div v-if="viewMode === 'record'" class="mt-4 rounded-xl border border-amber-500/25 bg-[#131008]/95 overflow-x-auto text-[#F5D061]">
      <table class="winner-table w-full text-sm">
        <thead>
          <tr>
            <th>券号/编号</th>
            <th>姓名 / 附名</th>
            <th>部门 / 称号</th>
            <th>中奖奖项</th>
            <th>中奖时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody v-if="pagedRecords.length">
          <tr v-for="row in pagedRecords" :key="row.recordKey">
            <td class="font-mono font-extrabold text-[#FFF3B0] text-base tracking-wider">{{ row.uid }}</td>
            <td class="text-amber-50">{{ row.name || '—' }}</td>
            <td class="text-xs text-amber-100/80">
              <span v-if="row.department && row.department !== '抽奖券'">{{ row.department }} </span>
              <span v-else-if="row.department !== '抽奖券'" class="opacity-50">—</span>
              <span v-if="row.identity" class="block text-amber-200/60 mt-0.5">{{ row.identity }}</span>
            </td>
            <td>
              <span class="font-semibold text-amber-100">{{ row.prizeName }}</span>
              <span v-if="row.isTemp" class="ml-1.5 inline-block px-1.5 py-0.5 rounded text-[10px] border border-amber-400/40 text-amber-200">临时</span>
            </td>
            <td class="text-xs text-amber-100/85">{{ row.prizeTime || '—' }}</td>
            <td>
              <button
                type="button"
                class="px-2.5 py-1 rounded text-xs border border-red-400/40 text-red-200 hover:bg-red-500/20 cursor-pointer"
                title="精确撤销该条中奖记录，不影响此人其他奖项"
                @click="requestRevokeRecord(row)"
              >
                撤销此条
              </button>
            </td>
          </tr>
        </tbody>
        <tbody v-else>
          <tr>
            <td colspan="6" class="text-center py-14 text-amber-200/60">
              {{ allRecords.length === 0 ? '暂无中奖记录，前往首页进行抽奖后此处自动展示' : '没有符合当前筛选条件的中奖记录，试试清空关键词或切换奖项' }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 按人/券号汇总视图 -->
    <div v-else class="mt-4 rounded-xl border border-amber-500/25 bg-[#131008]/95 overflow-x-auto text-[#F5D061]">
      <table class="winner-table w-full text-sm">
        <thead>
          <tr>
            <th>券号/编号</th>
            <th>姓名 / 附名</th>
            <th>中奖项数</th>
            <th>中奖奖项（含多次中奖）</th>
            <th>最近中奖时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody v-if="pagedSummaryRows.length">
          <tr v-for="row in pagedSummaryRows" :key="String(row.personId)">
            <td class="font-mono font-extrabold text-[#FFF3B0] text-base tracking-wider">{{ row.uid }}</td>
            <td class="text-amber-50">{{ row.name || '—' }}</td>
            <td class="font-bold">{{ row.records.length }}</td>
            <td class="whitespace-normal max-w-md">
              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="rec in row.records" :key="rec.recordKey"
                  class="inline-block px-2 py-0.5 rounded text-xs bg-amber-500/15 border border-amber-500/30 text-amber-100"
                  :title="`中奖时间：${rec.prizeTime}`"
                >{{ rec.prizeName }}</span>
              </div>
            </td>
            <td class="text-xs text-amber-100/85">{{ row.latestTime || '—' }}</td>
            <td>
              <button
                type="button"
                class="px-2.5 py-1 rounded text-xs border border-amber-400/40 text-amber-200 hover:bg-amber-500/15 cursor-pointer"
                @click="requestRevokeLatestForPerson(row.personId)"
              >
                撤销最近一项
              </button>
            </td>
          </tr>
        </tbody>
        <tbody v-else>
          <tr>
            <td colspan="6" class="text-center py-14 text-amber-200/60">
              {{ allRecords.length === 0 ? '暂无中奖记录' : '没有符合当前筛选条件的中奖人员' }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 分页栏 -->
    <div class="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-100/85">
      <div class="flex items-center gap-2">
        <span>每页显示</span>
        <select
          v-model.number="pageSize"
          class="rounded-lg border border-amber-500/40 bg-[#131008] text-amber-100 px-2 py-1.5 text-xs focus:outline-none"
        >
          <option v-for="size in pageSizes" :key="size" :value="size">{{ size }} 条</option>
        </select>
      </div>
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="px-3 py-1.5 rounded-lg border border-amber-500/35 text-xs disabled:opacity-40 cursor-pointer hover:bg-amber-500/10"
          :disabled="safeCurrentPage <= 1"
          @click="goPage(currentPage - 1)"
        >
          上一页
        </button>
        <span class="text-xs">第 <span class="font-bold text-[#FFF3B0]">{{ safeCurrentPage }}</span> / {{ totalPages }} 页</span>
        <button
          type="button"
          class="px-3 py-1.5 rounded-lg border border-amber-500/35 text-xs disabled:opacity-40 cursor-pointer hover:bg-amber-500/10"
          :disabled="safeCurrentPage >= totalPages"
          @click="goPage(currentPage + 1)"
        >
          下一页
        </button>
      </div>
    </div>

    <!-- 单条撤销确认弹窗 -->
    <dialog ref="revokeDialogRef" class="modal border-none">
      <div class="modal-box bg-[#14110A] text-[#F5D061] border border-[#D4AF37]/50 rounded-2xl">
        <h3 class="text-lg font-bold text-[#FFF3B0]">确认撤销这条中奖记录？</h3>
        <p class="py-3 text-sm text-amber-100/80">仅撤销下方这一次中奖记录，该人员/券号的其他中奖奖项不受影响。</p>
        <div v-if="revokeTarget" class="rounded-xl bg-black/45 border border-amber-500/25 p-4 space-y-1.5 text-sm">
          <p>券号/编号：<span class="font-mono font-bold text-lg text-[#FFF3B0]">{{ revokeTarget.uid }}</span></p>
          <p>姓名/附名：{{ revokeTarget.name }}</p>
          <p>撤销奖项：<span class="font-bold text-amber-300">{{ revokeTarget.prizeName }}</span></p>
          <p class="text-xs opacity-80">中奖时间：{{ revokeTarget.prizeTime || '—' }}</p>
        </div>
        <div class="modal-action">
          <form method="dialog" class="flex gap-3">
            <button class="btn border-amber-500/30 btn-ghost" :disabled="revoking">取消</button>
            <button
              type="button"
              class="btn bg-gradient-to-r from-[#F7D778] to-[#C99A2C] text-black border-none"
              :disabled="revoking"
              @click="confirmRevokeRecord"
            >
              {{ revoking ? '正在撤销...' : '确认撤销' }}
            </button>
          </form>
        </div>
      </div>
    </dialog>
  </div>
</template>

<style lang='scss' scoped>
.winner-table {
    border-collapse: collapse;
    th, td {
        padding: 11px 12px;
        text-align: left;
        border-bottom: 1px solid rgba(212, 175, 55, 0.12);
        white-space: nowrap;
    }
    th {
        font-size: 12px;
        font-weight: 500;
        color: rgba(245, 208, 97, 0.75);
        background: rgba(212, 175, 55, 0.06);
    }
    tbody tr:hover {
        background: rgba(212, 175, 55, 0.05);
    }
}
</style>
