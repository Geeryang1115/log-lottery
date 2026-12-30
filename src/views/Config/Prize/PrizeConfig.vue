<script setup lang='ts'>
import { Grip } from 'lucide-vue-next'
import { VueDraggable } from 'vue-draggable-plus'
import { useI18n } from 'vue-i18n'
import { HoverTip } from '@/components/index'
import PageHeader from '@/components/PageHeader/index.vue'
import { describePrizeBatches, getPrizeBatchSize } from '@/utils/prizeBatch'
import { usePrizeConfig } from './usePrizeConfig'

const { addPrize, addUniversalPrize, resetDefault, delAll, delItem, prizeList, currentPrize, unwonCount, changeBatchSize, changePrizePerson, changePrizeStatus, localImageList } = usePrizeConfig()
const { t } = useI18n()

function onBatchInputChange(item: any, e: Event) {
    const input = e.target as HTMLInputElement
    changeBatchSize(item, Number(input.value))
    input.value = String(getPrizeBatchSize(item))
}
</script>

<template>
  <div>
    <PageHeader :title="t('viewTitle.prizeManagement')">
      <template #buttons>
        <div class="flex w-full gap-3">
          <button class="btn btn-info btn-sm" @click="addPrize">
            {{ t('button.add') }}
          </button>
          <button class="btn btn-success btn-sm" title="自动抽取所有剩余未中奖的券号，通常放在最后压轴抽取" @click="addUniversalPrize">
            增加阳光普照奖
          </button>
          <button class="btn btn-warning btn-sm" title="三等奖40（10个一抽）/ 二等奖20（10个一抽）/ 一等奖3 / 特等奖1" @click="resetDefault">
            标准四档(40/20/3/1)
          </button>
          <button class="btn btn-info btn-sm" @click="resetDefault">
            {{ t('button.resetDefault') }}
          </button>
          <button class="btn btn-error btn-sm" @click="delAll">
            {{ t('button.allDelete') }}
          </button>
        </div>
      </template>
      <template #alerts>
        <div role="alert" class="w-full my-4 alert alert-info">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" class="w-6 h-6 stroke-current shrink-0">
            <path
              stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <span>{{ t('dialog.tipResetPrize') }}</span>
        </div>
      </template>
    </PageHeader>
    <VueDraggable
      v-model="prizeList"
      :animation="150"
      handle=".handle"
      class="p-0 m-0"
    >
      <div
        v-for="item in prizeList" :key="item.id" class="flex items-center justify-center gap-5 py-5"
        :class="currentPrize.id === item.id ? 'border border-dotted rounded-xl' : null"
      >
        <label class="flex items-center justify-center max-w-xs px-2 handle form-control">
          <Grip class="w-10 h-10 cursor-move handle" />
        </label>
        <label class="w-1/2 max-w-xs form-control">
          <div class="label">
            <span class="label-text">{{ t('table.prizeName') }}</span>
            <span v-if="item.isUniversal" class="badge badge-success badge-xs">阳光普照</span>
          </div>
          <input
            v-model="item.name" type="text" :placeholder="t('placeHolder.name')"
            class="w-full max-w-xs input-sm input input-bordered"
          >
        </label>
        <label class="flex items-center w-1/2 max-w-xs gap-2 form-control" :title="item.isAll ? '已中过其他奖的人也可参与本奖项' : '仅限从未中过奖的人参与'">
          <div class="label">
            <span class="label-text">{{ item.isUniversal ? '含已中奖者' : t('table.fullParticipation') }}</span>
          </div>
          <input
            type="checkbox" :checked="item.isAll" class="border-solid checkbox checkbox-secondary border"
            @change="item.isAll = !item.isAll"
          >
        </label>
        <label class="w-1/2 max-w-2xl form-control">
          <div class="label">
            <span class="label-text">{{ t('table.numberParticipants') }}</span>
          </div>
          <template v-if="!item.isUniversal">
            <input
              v-model="item.count" type="number" :placeholder="t('placeHolder.winnerCount')" class="w-full max-w-xs p-0 m-0 input-sm input input-bordered"
              @change="changePrizePerson(item)"
            >
            <div class="tooltip tooltip-bottom w-full" :data-tip="`${t('table.isDone') + item.isUsedCount}/${item.count}`">
              <progress class="progress w-full" :value="item.isUsedCount" :max="item.count" />
            </div>
          </template>
          <div v-else class="text-xs leading-6 text-success">
            自动抽取全部剩余未中奖者（当前 {{ unwonCount }} 人）
          </div>
        </label>
        <label class="flex items-center w-1/2 max-w-xs gap-2 form-control">
          <div class="label">
            <span class="label-text">{{ t('table.isDone') }}</span>
          </div>
          <input
            type="checkbox" :checked="item.isUsed" class="border-solid checkbox checkbox-secondary border"
            @change="changePrizeStatus(item)"
          >
        </label>
        <label class="w-full max-w-xs form-control">
          <div class="label">
            <span class="label-text">{{ t('table.image') }}</span>
          </div>
          <select v-model="item.picture" class="truncate select select-warning select-sm">
            <option v-if="item.picture.id" :value="{ id: '', name: '', url: '' }">❌</option>
            <option disabled selected>{{ t('table.selectPicture') }}</option>
            <option v-for="picItem in localImageList" :key="picItem.id" :title="picItem.name" class="w-full max-w-full" :value="picItem">
              <span class="truncate w-option-xs">{{ picItem.name }}</span>
            </option>
          </select>
        </label>
        <div class="w-64 shrink-0 form-control">
          <div class="label">
            <span class="label-text">{{ t('table.onceNumber') }}</span>
            <HoverTip
              :tip="t('tooltip.onceNumberMax')"
            />
          </div>

          <div v-if="!item.isUniversal" class="space-y-1.5" @click.stop>
            <div class="flex flex-wrap items-center gap-1.5">
              <input
                type="number"
                min="1"
                :max="item.count"
                :value="getPrizeBatchSize(item)"
                title="每次抽取多少个，修改后直接生效"
                class="w-20 input input-bordered input-sm"
                @change="onBatchInputChange(item, $event)"
              >
              <button
                v-for="preset in [1, 5, 10, 20]" :key="preset"
                type="button"
                class="btn btn-xs"
                :class="getPrizeBatchSize(item) === preset ? 'btn-warning' : 'btn-ghost border border-base-content/20'"
                @click="changeBatchSize(item, preset)"
              >
                {{ preset }}个
              </button>
              <button
                type="button"
                class="btn btn-xs"
                title="剩余名额全部安排抽完（超过单次上限40人时自动分批）"
                :class="getPrizeBatchSize(item) === item.count ? 'btn-warning' : 'btn-ghost border border-base-content/20'"
                @click="changeBatchSize(item, item.count)"
              >
                全抽
              </button>
            </div>
            <div class="text-xs opacity-75">
              {{ describePrizeBatches(item) }}
            </div>
            <ul
              v-if="item.separateCount.countList.length"
              class="flex flex-wrap w-full max-h-16 gap-1 p-0 m-0 overflow-y-auto"
            >
              <li
                v-for="se in item.separateCount.countList"
                :key="se.id"
                class="relative flex items-center justify-center w-7 h-6 text-xs bg-slate-600/60 rounded-sm"
              >
                <div
                  class="relative z-10 flex items-center justify-center w-full h-full tooltip"
                  :data-tip="`${t('tooltip.doneCount') + se.isUsedCount}/${se.count}`"
                >
                  <span>{{ se.count }}</span>
                </div>
                <div
                  class="absolute left-0 top-0 h-full bg-blue-400/35"
                  :style="`width:${se.isUsedCount * 100 / se.count}%`"
                />
              </li>
            </ul>
          </div>
          <div v-else class="text-xs leading-6 text-success">
            每次抽完剩余未中奖券号（人太多时自动分批展示）
          </div>
        </div>
        <label class="w-full max-w-xs form-control">
          <div class="label">
            <span class="label-text">{{ t('table.operation') }}</span>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-error btn-xs" @click="delItem(item)">{{ t('button.delete') }}</button>
          </div>
        </label>
      </div>
    </VueDraggable>
  </div>
</template>

<style lang='scss' scoped></style>
