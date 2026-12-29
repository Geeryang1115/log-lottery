<script setup lang='ts'>
import type { DrawBatchRecord } from '@/store/lotteryRecord'
import { computed, ref } from 'vue'
import { useToast } from 'vue-toast-notification'
import CustomDialog from '@/components/Dialog/index.vue'
import useStore from '@/store'
import { useLotteryRecordStore } from '@/store/lotteryRecord'
import { revokeBatch } from '@/utils/lotteryUndo'

const props = withDefaults(defineProps<{
    record?: DrawBatchRecord | null
    label?: string
    buttonClass?: string
    reloadOnDone?: boolean
}>(), {
    record: undefined,
    label: '撤销上一批抽奖',
    buttonClass: '',
    reloadOnDone: false,
})

const dialogRef = ref()
const toast = useToast()
const { personConfig, prizeConfig } = useStore()
const recordStore = useLotteryRecordStore()

const targetRecord = computed(() => props.record || recordStore.lastActiveRecord)
const previewNames = computed(() => {
    const list = targetRecord.value?.winners || []
    const names = list.slice(0, 20).map(item => item.name).join('、')
    return list.length > 20 ? `${names} 等 ${list.length} 人` : names
})

async function handleUndo() {
    const current = targetRecord.value
    if (!current || current.revoked) {
        return
    }
    const count = await revokeBatch(current.id, personConfig, prizeConfig, recordStore)
    const toastType: 'success' | 'warning' = count > 0 ? 'success' : 'warning'
    toast.open({
        message: count > 0 ? `已撤销「${current.prizeName}」的 ${count} 条中奖记录，人员已退回奖池` : '该批次已无可撤销的中奖记录',
        type: toastType,
        position: 'top-right',
        duration: 4000,
    })
    if (count > 0 && props.reloadOnDone) {
        setTimeout(() => window.location.reload(), 500)
    }
}
</script>

<template>
  <div class="inline-block">
    <button
      type="button"
      class="cursor-pointer"
      :class="buttonClass"
      :disabled="!targetRecord"
      @click="dialogRef?.showDialog()"
    >
      {{ label }}
    </button>
    <CustomDialog
      ref="dialogRef"
      title="确认撤销该批抽奖记录？"
      desc="撤销后，本批中奖人员将被移出对应奖项并重新进入可抽名单，奖项已抽数量同步回退。"
      submit-text="确认撤销"
      cancel-text="取消"
      :submit-func="handleUndo"
    >
      <template #content>
        <div v-if="targetRecord" class="rounded-lg bg-black/40 p-3 text-sm space-y-1.5 border border-amber-500/20">
          <p>奖项：<span class="font-bold text-amber-300">{{ targetRecord.prizeName }}</span></p>
          <p>抽奖时间：{{ targetRecord.time }}</p>
          <p>中奖人数：{{ targetRecord.winners.length }} 人</p>
          <p class="break-words opacity-85">名单：{{ previewNames }}</p>
        </div>
      </template>
    </CustomDialog>
  </div>
</template>
