<script setup lang='ts'>
import OfficialPrizeList from './parts/OfficialPrizeList/index.vue'
import OperationButton from './parts/OperationButton.vue'
import TemporaryList from './parts/TemporaryList.vue'
import { usePrizeList } from './usePrizeList'

const {
    temporaryPrize,
    deleteTemporaryPrize,
    addTemporaryPrize,
    prizeShow,
    currentPrize,
    localPrizeList,
    isMobile,
} = usePrizeList()
</script>

<template>
  <div v-if="localPrizeList.length || temporaryPrize.isShow" class="flex h-2/3 items-center overflow-hidden">
    <div class="h-full">
      <TemporaryList
        v-if="temporaryPrize.isShow"
        :temporary-prize="temporaryPrize"
        :add-temporary-prize="addTemporaryPrize"
        :delete-temporary-prize="deleteTemporaryPrize"
      />
      <OfficialPrizeList
        v-show="!temporaryPrize.isShow"
        v-model:prize-show="prizeShow"
        :temporary-prize-show="temporaryPrize.isShow"
        :local-prize-list="localPrizeList"
        :current-prize="currentPrize"
        :is-mobile="isMobile"
        :add-temporary-prize="addTemporaryPrize"
      />
    </div>
    <OperationButton v-if="!temporaryPrize.isShow" v-model:prize-show="prizeShow" :add-temporary-prize="addTemporaryPrize" />
  </div>
</template>

<style lang='scss' scoped>
@use "./index.scss";
</style>
