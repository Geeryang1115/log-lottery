<script setup lang='ts'>
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const definiteTime = defineModel<number | null>('definiteTime', { required: true })
const winMusic = defineModel<boolean>('winMusic', { required: true })
const ticketMode = defineModel<boolean>('ticketMode', { default: true })
const funEasterEgg = defineModel<boolean>('funEasterEgg', { default: true })
</script>

<template>
  <fieldset class="p-4 border text-setting fieldset bg-base-200 border-base-300 rounded-box w-xs pb-10">
    <legend class="fieldset-legend">
      {{ t('table.abilitySetting') }}
    </legend>

    <label class="flex flex-row items-center form-control">
      <div class="">
        <div class="label flex flex-col justify-start items-start">
          <label class="label">
            <span class="label-text text-left">{{ t('table.timedStop') }}</span>
            <div class="tooltip" :data-tip="t('tooltip.timedStop')">
              <button class="btn btn-circle h-4 hover:bg-base-300">
                ?
              </button>
            </div>
          </label>
          <input
            v-model="definiteTime" type="number" :placeholder="t('placeHolder.timedStop')"
            class="w-full max-w-xs input input-bordered"
          >
        </div>
      </div>
    </label>
    <div class="flex items-center justify-between w-full max-w-xs gap-2 mb-3 form-control">
      <div class="label">
        <span class="label-text">{{ t('table.playWinMusic') }}</span>
      </div>
      <input
        type="checkbox" :checked="winMusic" class="border-solid checkbox checkbox-secondary border"
        @change="winMusic = !winMusic"
      >
    </div>
    <div class="flex items-center justify-between w-full max-w-xs gap-2 mb-3 form-control">
      <div class="label">
        <span class="label-text">券号编码模式（按抽奖券数字抽）</span>
      </div>
      <input
        type="checkbox" :checked="ticketMode" class="border-solid checkbox checkbox-warning border"
        @change="ticketMode = !ticketMode"
      >
    </div>
    <div class="flex items-center justify-between w-full max-w-xs gap-2 form-control">
      <div class="label">
        <span class="label-text">趣味彩蛋（中奖后展示，不影响概率）</span>
      </div>
      <input
        type="checkbox" :checked="funEasterEgg" class="border-solid checkbox checkbox-warning border"
        @change="funEasterEgg = !funEasterEgg"
      >
    </div>
  </fieldset>
</template>

<style scoped>

</style>
