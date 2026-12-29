<script setup lang='ts'>
import { useFullscreen } from '@vueuse/core'
import { useQRCode } from '@vueuse/integrations/useQRCode'
import { Maximize, Minimize, TabletSmartphone } from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import CustomDialog from '@/components/Dialog/index.vue'
import { useStageDisplay } from '@/hooks/useStageDisplay'
import useStore from '@/store'
import { getOriginUrl, getUniqueSignature } from '@/utils/auth'
import { usePlayMusic } from './usePlayMusic'

const serverConfig = useStore().serverConfig
const {
    getServerStatus: serverStatus,
} = storeToRefs(serverConfig)
const { playMusic, currentMusic, nextPlay } = usePlayMusic()
const { isFullscreen, toggle: toggleScreen } = useFullscreen()
const { t } = useI18n()
const router = useRouter()
const route = useRoute()
const { isBigScreen } = useStageDisplay()

const customDialogRef = ref()
const mobileUrl = shallowRef<string>('')
const qrCodeImg = useQRCode(mobileUrl)
const visible = ref(true)
const isHome = computed(() => route.path === '/log-lottery' || route.path === '/log-lottery/home' || route.path === '/')

function enterConfig() {
    router.push('/log-lottery/config')
}
function enterHome() {
    router.push('/log-lottery')
}
async function openMobileQrCode() {
    const originUrl = getOriginUrl()
    const userSignature = await getUniqueSignature()
    mobileUrl.value = `${originUrl}/log-lottery/mobile?userSignature=${userSignature}`
    customDialogRef.value.showDialog()
}
function handleSubmit() {
}

watch(() => route, (val) => {
    const { meta } = val
    if (meta && meta.isMobile) {
        visible.value = false
    }
}, { immediate: true })
</script>

<template>
  <div
    v-if="visible"
    class="right-dock flex flex-col gap-2.5 transition-opacity duration-300"
    :class="{ 'opacity-15 hover:opacity-100': isBigScreen && isHome }"
  >
    <CustomDialog
      ref="customDialogRef"
      title=""
      :submit-func="handleSubmit"
      footer="center"
      dialog-class="h-120 p-6"
    >
      <template #content>
        <div class="flex w-full justify-center h-90">
          <img :src="qrCodeImg" alt="qr code">
        </div>
      </template>
    </CustomDialog>
    <div v-if="!isHome" class="tooltip tooltip-left" :data-tip="t('tooltip.toHome')">
      <div class="dock-btn" @click="enterHome">
        <svg-icon name="home" />
      </div>
    </div>
    <div v-if="isHome" class="tooltip tooltip-left" :data-tip="t('tooltip.settingConfiguration')">
      <div class="dock-btn" @click="enterConfig">
        <svg-icon name="setting" />
      </div>
    </div>
    <div class="tooltip tooltip-left" :data-tip="currentMusic.item ? `${currentMusic.item.name}\n\r ${t('tooltip.nextSong')}` : t('tooltip.noSongPlay')">
      <div
        class="dock-btn"
        @click="playMusic(currentMusic.item)"
        @click.right.prevent="nextPlay"
      >
        <svg-icon :name="currentMusic.paused ? 'play' : 'pause'" />
      </div>
    </div>
    <div v-if="!isHome" class="tooltip tooltip-left" :data-tip="isFullscreen ? '退出全屏 (F)' : '全屏 (F)'">
      <div class="dock-btn" @click="toggleScreen">
        <Minimize v-if="isFullscreen" class="w-4 h-4" />
        <Maximize v-else class="w-4 h-4" />
      </div>
    </div>
    <div v-if="serverStatus" class="tooltip tooltip-left" data-tip="访问手机端">
      <div class="dock-btn" @click="openMobileQrCode">
        <TabletSmartphone class="w-4 h-4" />
      </div>
    </div>
  </div>
</template>

<style lang='scss' scoped>
.dock-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 38px;
    height: 38px;
    cursor: pointer;
    border-radius: 12px 0 0 12px;
    background: rgba(16, 14, 8, 0.85);
    border: 1px solid rgba(212, 175, 55, 0.35);
    border-right: none;
    color: #F5D061;
    transition: all 0.2s ease;

    &:hover {
        background: rgba(58, 44, 12, 0.92);
        color: #FFF3B0;
        box-shadow: -4px 0 16px rgba(212, 175, 55, 0.25);
    }

    :deep(svg) {
        width: 18px;
        height: 18px;
        fill: currentColor;
    }
}
</style>
