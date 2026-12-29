<script setup lang='ts'>
import type { FullBackupData } from '@/utils/backup'
import { DatabaseBackup, Download, RotateCcw, Upload } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useToast } from 'vue-toast-notification'
import PageHeader from '@/components/PageHeader/index.vue'
import StatsPanel from '@/components/StatsPanel/index.vue'
import UndoBatchButton from '@/components/UndoBatchButton/index.vue'
import useStore from '@/store'
import { useLotteryRecordStore } from '@/store/lotteryRecord'
import { downloadBackupJson, exportFullBackup, restoreFullBackup, validateFullBackup } from '@/utils/backup'
import { readFileAsJsonData } from '@/utils/file'
import { revokeAllDrawResults } from '@/utils/lotteryUndo'

const { t } = useI18n()
const router = useRouter()
const toast = useToast()

const { personConfig, prizeConfig, globalConfig } = useStore()
const recordStore = useLotteryRecordStore()

const recentRecords = computed(() => recordStore.records.slice(0, 100))

const revokeAllDialogRef = ref<HTMLDialogElement>()
const revokingAll = ref(false)
const revokeAllError = ref('')
const revokeAllSummary = computed(() => {
    const list = personConfig.getAllPersonList
    const winners = list.filter(p => p.isWin || (p.prizeId && p.prizeId.length > 0)).length
    const times = list.reduce((s, p) => s + (p.prizeId?.length || 0), 0)
    return { winners, times, batches: recordStore.activeRecords.length }
})

async function confirmRevokeAll() {
    if (revokingAll.value) {
        return
    }
    revokingAll.value = true
    revokeAllError.value = ''
    try {
        const res = await revokeAllDrawResults(personConfig, prizeConfig, recordStore)
        revokeAllDialogRef.value?.close()
        notify(`已全部撤销：${res.clearedPersons} 个中奖券号/人员已退回未中奖池，清空 ${res.clearedTimes} 条中奖记录与批次历史`)
    }
    catch (err: any) {
        revokeAllError.value = `全部撤销失败：${err?.message || '本地数据库写入异常'}`
    }
    finally {
        revokingAll.value = false
    }
}

function notify(message: string, type: 'success' | 'error' | 'warning' = 'success') {
    toast.open({ message, type, position: 'top-right', duration: 4000 })
}

const exporting = ref(false)
async function handleExportBackup() {
    if (exporting.value) {
        return
    }
    exporting.value = true
    try {
        const backup = await exportFullBackup({
            allPersonList: personConfig.personConfig.allPersonList,
            alreadyPersonList: personConfig.personConfig.alreadyPersonList,
            prizeConfigState: prizeConfig.prizeConfig,
            globalConfigState: globalConfig.getGlobalConfig,
            lotteryRecords: recordStore.records,
        })
        downloadBackupJson(backup)
        notify(`备份导出成功（含 ${backup.images.length} 张图片、${backup.audios.length} 个音频）`)
    }
    catch (err: any) {
        notify(`备份导出失败：${err?.message || '未知错误'}`, 'error')
    }
    finally {
        exporting.value = false
    }
}

const backupFileInput = ref<HTMLInputElement>()
const restoreDialogRef = ref()
const pendingBackup = ref<FullBackupData | null>(null)
const restoring = ref(false)

async function onBackupFileChange(e: Event) {
    const input = e.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file) {
        return
    }
    try {
        const text = await readFileAsJsonData(file)
        const parsed = JSON.parse(text)
        const check = validateFullBackup(parsed)
        if (!check.valid) {
            notify(check.message, 'error')
            return
        }
        pendingBackup.value = parsed as FullBackupData
        restoreDialogRef.value?.showModal()
    }
    catch (err: any) {
        notify(`无法解析备份文件：${err?.message || '文件格式错误'}`, 'error')
    }
}

async function confirmRestore() {
    if (!pendingBackup.value || restoring.value) {
        return
    }
    restoring.value = true
    try {
        await restoreFullBackup(pendingBackup.value)
        notify('备份恢复成功，页面即将重新加载', 'success')
        setTimeout(() => window.location.reload(), 600)
    }
    catch (err: any) {
        restoring.value = false
        restoreDialogRef.value?.close()
        notify(`备份恢复失败：${err?.message || '未知错误'}`, 'error')
    }
}
</script>

<template>
  <div class="w-4/5 mx-auto pb-12">
    <PageHeader title="数据备份与抽奖记录撤销" />

    <!-- 抽奖实时统计看板 -->
    <div class="mt-4 rounded-xl border border-[#D4AF37]/35 bg-[#0f0d07] p-5 shadow">
      <StatsPanel :show-batch-list="false" />
    </div>

    <!-- 数据备份恢复 -->
    <div class="mt-6 rounded-xl border border-base-300 bg-base-200/70 p-6 shadow">
      <div class="flex items-center gap-2 text-lg font-bold">
        <DatabaseBackup class="w-5 h-5" />
        <span>完整数据备份与恢复（断网可用）</span>
      </div>
      <p class="text-sm opacity-75 mt-2">
        备份内容包含：全部人员名单及中奖状态、奖项配置与已抽数量、界面主题/公司名/年会主题/背景设置、抽奖批次历史，以及本地上传的图片和音乐文件。可用于换电脑、换浏览器或活动前恢复现场数据。
      </p>
      <div class="flex flex-wrap gap-3 mt-4">
        <button
          type="button"
          class="btn btn-primary"
          :disabled="exporting"
          @click="handleExportBackup"
        >
          <Download v-if="!exporting" class="w-4 h-4" />
          <span v-else class="loading loading-spinner loading-xs" />
          {{ exporting ? '正在打包图片与音乐...' : '导出完整备份（JSON）' }}
        </button>
        <button type="button" class="btn btn-outline btn-primary" @click="backupFileInput?.click()">
          <Upload class="w-4 h-4" />
          导入备份并恢复
        </button>
        <input
          ref="backupFileInput"
          type="file"
          accept=".json,application/json"
          class="hidden"
          @change="onBackupFileChange"
        >
        <button type="button" class="btn btn-outline" @click="router.push('/log-lottery/config/person/all')">
          前往 Excel 人员导入 / 结果导出
        </button>
      </div>
    </div>

    <!-- 撤销抽奖记录 -->
    <div class="mt-6 rounded-xl border border-base-300 bg-base-200/70 p-6 shadow">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2 text-lg font-bold">
          <RotateCcw class="w-5 h-5" />
          <span>抽奖记录撤销</span>
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <UndoBatchButton
            label="撤销上一批抽奖"
            button-class="btn btn-warning"
          />
          <button
            type="button"
            class="btn btn-sm btn-error"
            :disabled="revokeAllSummary.times === 0 && revokeAllSummary.batches === 0"
            @click="revokeAllError = ''; revokeAllDialogRef?.showModal()"
          >
            全部撤销
          </button>
          <button
            type="button"
            class="btn btn-outline btn-sm"
            @click="router.push('/log-lottery/config/person/already')"
          >
            按个人撤销（前往中奖人员页）
          </button>
        </div>
      </div>
      <p class="text-sm opacity-75 mt-2">
        仅对点击「继续」确认入库的抽奖批次生效；撤销会将中奖人从对应奖项移除并退回奖池、回退奖项已抽人数与分批计数。「中奖人员」页可按单条精确撤销；「全部撤销」一键将所有中奖券号退回未中奖池并清零全部奖项与批次进度（不删人员名单和奖项配置）。
      </p>

      <div class="overflow-x-auto mt-4">
        <table class="table">
          <thead>
            <tr>
              <th>时间</th>
              <th>奖项名称</th>
              <th>人数</th>
              <th>中奖名单</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody v-if="recentRecords.length">
            <tr v-for="record in recentRecords" :key="record.id" :class="{ 'opacity-55': record.revoked }">
              <td class="whitespace-nowrap">{{ record.time }}</td>
              <td>{{ record.prizeName }}</td>
              <td>{{ record.winners.length }}</td>
              <td class="max-w-md">
                <span class="line-clamp-2 break-words">{{ record.winners.map(w => w.name).join('、') }}</span>
              </td>
              <td>
                <span class="badge" :class="record.revoked ? 'badge-ghost' : 'badge-success'">
                  {{ record.revoked ? '已撤销' : '有效' }}
                </span>
              </td>
              <td>
                <UndoBatchButton
                  v-if="!record.revoked"
                  :record="record"
                  label="撤销本批"
                  button-class="btn btn-xs btn-warning"
                />
                <span v-else class="text-xs opacity-60">—</span>
              </td>
            </tr>
          </tbody>
          <tbody v-else>
            <tr>
              <td colspan="6" class="text-center py-8 opacity-65">暂无已确认的抽奖批次记录（从本次升级后的首次确认抽奖开始记录）</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <dialog ref="restoreDialogRef" class="modal border-none">
      <div class="modal-box">
        <h3 class="text-lg font-bold">确认用备份覆盖当前数据？</h3>
        <p class="py-3 text-sm text-error">此操作会替换当前浏览器中的人员、中奖记录、奖项、界面配置以及本地图片/音乐库，建议先导出一份当前备份再恢复。</p>
        <div v-if="pendingBackup" class="rounded-lg bg-base-200 p-4 space-y-1.5 text-sm">
          <p>备份导出时间：{{ pendingBackup.exportedAt || '未知' }}</p>
          <p>人员数量：{{ pendingBackup.allPersonList.length }} 人</p>
          <p>奖项数量：{{ pendingBackup.prizeConfig?.prizeList?.length || 0 }} 个</p>
          <p>包含图片：{{ pendingBackup.images?.length || 0 }} 张 / 音频：{{ pendingBackup.audios?.length || 0 }} 个</p>
          <p>主题标题：{{ pendingBackup.globalConfig?.topTitle }} {{ pendingBackup.globalConfig?.companyName }}</p>
        </div>
        <div class="modal-action">
          <form method="dialog" class="flex gap-3">
            <button class="btn" :disabled="restoring">取消</button>
            <button class="btn btn-primary" :disabled="restoring" @click.prevent="confirmRestore">
              {{ restoring ? '正在恢复...' : '确认覆盖并恢复' }}
            </button>
          </form>
        </div>
      </div>
    </dialog>

    <dialog ref="revokeAllDialogRef" class="modal border-none">
      <div class="modal-box bg-[#14110A] text-[#F5D061] border border-red-500/50 rounded-2xl">
        <h3 class="text-lg font-bold text-red-300">确认全部撤销所有中奖结果？</h3>
        <p class="py-3 text-sm text-amber-100/85 leading-relaxed">
          此操作会一次性撤销全部抽奖结果：所有中奖人员/券号退回未中奖池，正式四档与临时奖的已抽数量、分批计数全部归零，批次撤销历史清空。
          <span class="block mt-1 text-emerald-300/90">保留：全部券号/人员名单、奖项名称与人数配置、公司名与主题背景设置、本地图片和音乐。</span>
        </p>
        <div class="rounded-xl bg-black/45 border border-amber-500/25 p-4 space-y-1.5 text-sm">
          <p>即将退回奖池的中奖券号/人员：<span class="font-bold text-lg text-[#FFF3B0]">{{ revokeAllSummary.winners }}</span> 个</p>
          <p>即将清零的中奖记录：<span class="font-bold text-[#FFF3B0]">{{ revokeAllSummary.times }}</span> 条</p>
          <p>即将清空的有效批次：<span class="font-bold text-[#FFF3B0]">{{ revokeAllSummary.batches }}</span> 个</p>
        </div>
        <p class="mt-3 text-xs text-amber-200/70">建议先点下方「先导出备份」下载一份当前完整数据 JSON，以防撤销后需要找回。</p>
        <p v-if="revokeAllError" class="mt-2 text-sm text-red-400">{{ revokeAllError }}</p>
        <div class="modal-action">
          <button
            type="button"
            class="btn btn-sm btn-outline btn-warning mr-auto"
            :disabled="exporting || revokingAll"
            @click="handleExportBackup"
          >
            {{ exporting ? '正在导出备份...' : '先导出备份' }}
          </button>
          <form method="dialog" class="flex gap-3">
            <button class="btn btn-ghost border-amber-500/30" :disabled="revokingAll">取消</button>
            <button
              type="button"
              class="btn btn-error"
              :disabled="revokingAll"
              @click="confirmRevokeAll"
            >
              {{ revokingAll ? '正在撤销...' : '确认全部撤销' }}
            </button>
          </form>
        </div>
      </div>
    </dialog>
  </div>
</template>

<style lang='scss' scoped>

</style>
