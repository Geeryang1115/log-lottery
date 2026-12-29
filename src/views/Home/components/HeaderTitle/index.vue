<script setup lang='ts'>
import type { CSSProperties } from 'vue'
import { computed, toRefs } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { rgbToHex } from '@/utils/color'

interface Props {
    textSize: number
    textColor: string
    topTitle: string
    currentPrizeName?: string
    companyName?: string
    annualTheme?: string
    isBigScreen?: boolean
    tableData: any[]
    setDefaultPersonList: () => void
    isInitialDone: boolean
    titleFont: string
    titleFontSyncGlobal: boolean
}

const props = withDefaults(defineProps<Props>(), {
    currentPrizeName: '',
    companyName: '',
    annualTheme: '',
    isBigScreen: false,
})
const router = useRouter()
const { tableData, textSize, textColor, topTitle, currentPrizeName, companyName, annualTheme, isBigScreen, setDefaultPersonList, titleFont, titleFontSyncGlobal } = toRefs(props)
const displayTitle = computed(() => (currentPrizeName.value || '').trim() || topTitle.value)
const isTextColor = computed(() => {
    return rgbToHex(textColor.value) !== '#00000000'
})
const titleStyle = computed(() => {
    const len = Math.max(1, displayTitle.value.length)
    let baseSize: number
    if (len <= 4) {
        baseSize = Math.max(isBigScreen.value ? 96 : 78, textSize.value * (isBigScreen.value ? 3 : 2.6))
    }
    else if (len <= 8) {
        baseSize = Math.max(isBigScreen.value ? 80 : 64, textSize.value * (isBigScreen.value ? 2.6 : 2.05))
    }
    else {
        baseSize = Math.max(36, (isBigScreen.value ? 80 : 64) * (8 / len))
    }
    const style: CSSProperties = {
        fontSize: `${Math.round(baseSize)}px`,
        transition: 'font-size 0.25s ease',
    }
    if (!titleFontSyncGlobal.value) {
        style.fontFamily = titleFont.value
    }
    if (isTextColor.value && !titleFontSyncGlobal.value) {
        style.color = textColor.value
    }

    return style
})
const { t } = useI18n()
</script>

<template>
  <div class="relative flex flex-col items-center justify-center w-full pointer-events-none">
    <div v-if="companyName" class="flex items-center gap-4 mb-0.5 text-[#E8C766] tracking-[0.35em] font-medium" :style="{ fontSize: isBigScreen ? '24px' : '18px' }">
      <span class="gold-wing-line h-[1px] w-16" />
      <span class="text-[#FFF0B3]">{{ companyName }}</span>
      <span class="gold-wing-line h-[1px] w-16 rotate-180" />
    </div>

    <h2
      class="m-0 tracking-widest text-center leading-tight gold-title-text py-0.5"
      :style="titleStyle"
    >
      {{ displayTitle }}
    </h2>

    <div v-if="annualTheme" class="flex items-center gap-3 mt-0.5 px-4 py-0.5 rounded-full bg-[#0b0904]/80 text-[#C9A44C] tracking-[0.35em] text-xs uppercase">
      <span class="gold-wing-line h-[1px] w-10" />
      <span>{{ annualTheme }}</span>
      <span class="gold-wing-line h-[1px] w-10 rotate-180" />
    </div>

    <div v-if="tableData.length <= 0 || !isInitialDone" class="flex gap-3 mt-4 pointer-events-auto">
      <template v-if="isInitialDone">
        <button
          class="cursor-pointer gold-btn-outline px-6 py-2.5 rounded-full font-medium"
          @click="router.push('config')"
        >
          {{ t('button.noInfoAndImport') }}
        </button>
        <button
          class="cursor-pointer gold-btn-primary px-6 py-2.5 rounded-full font-medium"
          @click="setDefaultPersonList"
        >
          {{ t('button.useDefault') }}
        </button>
      </template>
      <div v-else class="flex gap-3 items-center text-[#F5D061]">
        <span class="loading loading-spinner loading-lg" />
        <span>{{ t('button.loading') }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.gold-title-text {
    background: linear-gradient(180deg, #FFF9DB 0%, #F7D778 38%, #D4AF37 68%, #9E7418 100%);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    filter: drop-shadow(0 0 26px rgba(212, 175, 55, 0.38)) drop-shadow(0 4px 14px rgba(0, 0, 0, 0.85));
    text-shadow: none;
    font-weight: 800;
}

.gold-wing-line {
    background: linear-gradient(90deg, transparent, #D4AF37);
}

.gold-btn-outline {
    border: 1px solid rgba(212, 175, 55, 0.65);
    color: #F5D061;
    background: rgba(16, 14, 8, 0.8);
}

.gold-btn-primary {
    background: linear-gradient(135deg, #F7D778, #C99A2C);
    color: #1A1304;
}
</style>
