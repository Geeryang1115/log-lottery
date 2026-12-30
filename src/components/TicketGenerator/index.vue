<script setup lang='ts'>
import { computed, ref } from 'vue'
import { useToast } from 'vue-toast-notification'
import useStore from '@/store'
import { useLotteryRecordStore } from '@/store/lotteryRecord'
import { IndexDb } from '@/utils/dexie'
import { buildTicketPersons } from '@/utils/ticketAlias'
import { filterExcludedPersons } from '@/utils/ticketExclude'

const { globalConfig, prizeConfig, personConfig } = useStore()
const recordStore = useLotteryRecordStore()
const toast = useToast()

const dialogRef = ref<HTMLDialogElement>()
const startText = ref('1')
const endText = ref('200')
const padLength = ref(3)
const excludeText = ref('')
const excludeDigitText = ref('')
const aliasMode = ref<'alias' | 'guest'>('alias')
const enableEgg = ref(true)
const resetPrizeProgress = ref(true)
const errorMsg = ref('')
const submitting = ref(false)

const excludeList = computed(() => excludeText.value.split(/[,，\s]+/).filter(Boolean))
const excludeDigits = computed(() => Array.from(new Set(excludeDigitText.value.split(/[,，\s]+/).filter(s => /^\d+$/.test(s)))))

const validation = computed(() => {
    const start = Number(startText.value)
    const end = Number(endText.value)
    const pad = Number(padLength.value)
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < 0) {
        return { valid: false, message: '起始编号和结束编号必须是非负整数', count: 0, start, end, pad: 0 }
    }
    if (end < start) {
        return { valid: false, message: '结束编号不能小于起始编号', count: 0, start, end, pad }
    }
    if (end - start + 1 > 100000) {
        return { valid: false, message: '单次最多生成 100000 个券号，请缩小范围', count: 0, start, end, pad }
    }
    if (!Number.isInteger(pad) || pad < 0 || pad > 10) {
        return { valid: false, message: '补零位数请在 0~10 之间（0 表示不补零）', count: 0, start, end, pad }
    }
    const excludeNumeric = excludeList.value.map(s => String(Number(s))).filter(s => s !== 'NaN')
    const excludeSet = new Set(excludeNumeric)
    const digits = excludeDigits.value
    let count = 0
    for (let i = start; i <= end; i++) {
        const raw = String(i)
        if (!excludeSet.has(raw) && !digits.some(d => raw.includes(d))) {
            count++
        }
    }
    return { valid: count > 0, message: count > 0 ? '' : '排除后没有剩余券号', count, start, end, pad }
})

const previewList = computed(() => {
    if (!validation.value.valid) {
        return []
    }
    return buildTicketPersons({
        startNo: validation.value.start,
        endNo: validation.value.end,
        padLength: validation.value.pad,
        excludeCodes: excludeList.value,
        excludeDigits: excludeDigits.value,
        aliasMode: aliasMode.value,
    }).slice(0, 3)
})

function showDialog() {
    errorMsg.value = ''
    excludeText.value = (personConfig.excludeRules?.excludeCodes || []).join(', ')
    excludeDigitText.value = (personConfig.excludeRules?.excludeDigits || []).join(', ')
    dialogRef.value?.showModal()
}

function closeDialog() {
    dialogRef.value?.close()
}

async function handleGenerate() {
    if (!validation.value.valid || submitting.value) {
        errorMsg.value = validation.value.message || '输入参数无效'
        return
    }
    submitting.value = true
    errorMsg.value = ''
    try {
        const excludeCodes = excludeList.value
        const digits = excludeDigits.value
        personConfig.setTicketExcludeRules(excludeCodes, digits)
        const generated = buildTicketPersons({
            startNo: validation.value.start,
            endNo: validation.value.end,
            padLength: validation.value.pad,
            excludeCodes,
            excludeDigits: digits,
            aliasMode: aliasMode.value,
        })
        const deduped = Array.from(new Map(filterExcludedPersons(generated, excludeCodes, digits).map(p => [p.uid, p])).values())

        const db = new IndexDb('person', ['allPersonList', 'alreadyPersonList'], 1, ['createTime']) as any
        await db.dbStore.table('allPersonList').clear()
        await db.dbStore.table('allPersonList').bulkPut(deduped)
        await db.dbStore.table('alreadyPersonList').clear()
        personConfig.personConfig.allPersonList = deduped
        personConfig.personConfig.alreadyPersonList = []

        if (resetPrizeProgress.value) {
            const pStore = prizeConfig.prizeConfig
            pStore.prizeList.forEach((p) => {
                p.isUsedCount = 0
                p.isUsed = false
                if (p.separateCount?.countList) {
                    p.separateCount.countList.forEach(c => c.isUsedCount = 0)
                }
            })
            if (pStore.prizeList.length > 0) {
                prizeConfig.setCurrentPrize(pStore.prizeList[0])
            }
            prizeConfig.resetTemporaryPrize()
        }

        globalConfig.setTicketMode(true)
        globalConfig.setIsShowAvatar(false)
        globalConfig.setFunEasterEgg(enableEgg.value)
        recordStore.clearRecords()

        closeDialog()
        toast.open({ message: `已生成 ${deduped.length} 个抽奖券编码（已应用排除规则），即将刷新舞台`, type: 'success', position: 'top-right' })
        setTimeout(() => window.location.reload(), 450)
    }
    catch (err: any) {
        submitting.value = false
        errorMsg.value = `生成失败：${err?.message || '未知错误'}`
    }
}

defineExpose({ showDialog })
</script>

<template>
  <dialog ref="dialogRef" class="modal border-none">
    <div class="modal-box w-11/12 max-w-2xl bg-[#14110A] text-[#F5D061] border border-[#D4AF37]/50 rounded-2xl">
      <h3 class="text-lg font-bold text-[#FFF3B0]">按抽奖券数字编码生成名单</h3>
      <p class="mt-2 text-xs text-amber-100/75 leading-relaxed">
        适用于凭实体抽奖券抽奖（不确认持券人姓名、含外来嘉宾）。每个券号生成后系统会自动附上趣味雅号和趣味称号作为展示名称；中奖与去重均以券号唯一编号判定。
      </p>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
        <label class="form-control">
          <span class="label-text text-xs text-amber-200 mb-1">起始编号</span>
          <input v-model="startText" type="number" min="0" class="input input-bordered input-sm bg-black/40 border-[#D4AF37]/40 text-amber-100">
        </label>
        <label class="form-control">
          <span class="label-text text-xs text-amber-200 mb-1">结束编号</span>
          <input v-model="endText" type="number" min="0" class="input input-bordered input-sm bg-black/40 border-[#D4AF37]/40 text-amber-100">
        </label>
        <label class="form-control">
          <span class="label-text text-xs text-amber-200 mb-1">补零位数（0 不补零）</span>
          <input v-model="padLength" type="number" min="0" max="10" class="input input-bordered input-sm bg-black/40 border-[#D4AF37]/40 text-amber-100">
        </label>
      </div>

      <label class="form-control mt-3 block">
        <span class="label-text text-xs text-amber-200 mb-1">精确排除指定号码（选填，只排除完整号码本身，如作废券 13, 44）</span>
        <input v-model="excludeText" type="text" placeholder="如：13, 44, 250" class="input input-bordered input-sm w-full bg-black/40 border-[#D4AF37]/40 text-amber-100">
      </label>

      <label class="form-control mt-3 block">
        <span class="label-text text-xs text-amber-200 mb-1">去除含指定数字的编号（选填，如填 4，则 4、14、40 等含 4 的编号都会去除）</span>
        <input v-model="excludeDigitText" type="text" placeholder="如：4（多个数字用逗号分隔，如 4, 7）" class="input input-bordered input-sm w-full bg-black/40 border-[#D4AF37]/40 text-amber-100">
      </label>

      <div class="mt-4 space-y-2 text-sm">
        <label class="flex items-center gap-2 cursor-pointer">
          <input v-model="aliasMode" type="radio" value="alias" class="radio radio-warning radio-sm">
          <span>自动附趣味雅号（如「鸿运锦鲤」，同一券号固定对应同一名称）</span>
        </label>
        <label class="flex items-center gap-2 cursor-pointer">
          <input v-model="aliasMode" type="radio" value="guest" class="radio radio-warning radio-sm">
          <span>统一命名为「嘉宾 + 券号」（如「嘉宾 001」）</span>
        </label>
        <div class="flex flex-wrap gap-6 pt-2">
          <label class="flex items-center gap-2 cursor-pointer">
            <input v-model="enableEgg" type="checkbox" class="checkbox checkbox-warning checkbox-sm">
            <span>开启趣味彩蛋</span>
          </label>
          <label class="flex items-center gap-2 cursor-pointer">
            <input v-model="resetPrizeProgress" type="checkbox" class="checkbox checkbox-warning checkbox-sm">
            <span>同时清零现有奖项已抽进度（保留奖项名称与人数）</span>
          </label>
        </div>
      </div>

      <div v-if="previewList.length" class="mt-4 rounded-xl bg-black/45 border border-amber-500/25 p-3">
        <div class="text-xs opacity-75 mb-2">生成预览（预计共 {{ validation.count }} 个券号）：</div>
        <div class="flex flex-wrap gap-3">
          <div
            v-for="item in previewList" :key="item.uuid"
            class="rounded-lg border border-[#D4AF37]/60 bg-gradient-to-b from-[#2c210b] to-[#131007] px-4 py-2.5 text-center min-w-32"
          >
            <div class="text-2xl font-extrabold tracking-widest text-[#FFF3B0]">{{ item.uid }}</div>
            <div class="text-xs text-[#F5D061] mt-0.5">{{ item.name }}</div>
            <div class="text-[11px] text-amber-200/70 mt-0.5">{{ item.identity }}</div>
          </div>
        </div>
      </div>

      <p class="mt-3 text-xs text-amber-300/80">
        注意：生成新名单会替换当前全部人员名单并清空历史批次撤销记录（已中奖结果请先导出或备份）。默认启用首页「券号模式」显示大号券号。
      </p>
      <p v-if="errorMsg" class="mt-2 text-sm text-red-400">{{ errorMsg }}</p>

      <div class="modal-action">
        <button type="button" class="btn btn-ghost border-amber-500/30" :disabled="submitting" @click="closeDialog">取消</button>
        <button
          type="button"
          class="btn bg-gradient-to-r from-[#F7D778] to-[#C99A2C] text-black border-none"
          :disabled="submitting || !validation.valid"
          @click="handleGenerate"
        >
          {{ submitting ? '正在写入本地库...' : `生成 ${validation.count} 个券号` }}
        </button>
      </div>
    </div>
  </dialog>
</template>
