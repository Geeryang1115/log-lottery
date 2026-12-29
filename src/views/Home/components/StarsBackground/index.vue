<script setup lang='ts'>
import localforage from 'localforage'
import Sparticles from 'sparticles'
import { onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps({
    homeBackground: {
        type: Object,
        default: () => ({
            id: '',
            name: '',
            url: '',
        }),
    },
})
const imageDbStore = localforage.createInstance({
    name: 'imgStore',
})
const imgUrl = ref('')
const starRef = ref<HTMLElement>()

const options = {
    shape: 'star',
    color: ['#D4AF37', '#F5D061', '#FFF3B0', '#B8860B'],
    parallax: 1.2,
    rotate: true,
    twinkle: true,
    speed: 5,
    count: 130,
    minSize: 3,
    maxSize: 11,
    maxAlpha: 0.85,
    minAlpha: 0.15,
    glow: 8,
}
let sparticleInstance: any = null
let currentObjectUrl = ''
let loadToken = 0

async function resolveBackgroundImage(item: any): Promise<string> {
    if (!item || !item.url) {
        return ''
    }
    if (item.url === 'Storage') {
        const imageData = await imageDbStore.getItem(item.id) as any
        if (imageData?.data) {
            const url = URL.createObjectURL(imageData.data)
            return url
        }
        return ''
    }
    return String(item.url)
}

async function updateBackground() {
    const token = ++loadToken
    const resolved = await resolveBackgroundImage(props.homeBackground)
    if (token !== loadToken) {
        if (resolved.startsWith('blob:')) {
            URL.revokeObjectURL(resolved)
        }
        return
    }
    if (currentObjectUrl) {
        URL.revokeObjectURL(currentObjectUrl)
        currentObjectUrl = ''
    }
    if (resolved.startsWith('blob:')) {
        currentObjectUrl = resolved
    }
    imgUrl.value = resolved
}

watch(() => props.homeBackground, updateBackground, { deep: true, immediate: true })

onMounted(() => {
    if (starRef.value) {
        sparticleInstance = new Sparticles(starRef.value, options)
    }
})

onUnmounted(() => {
    loadToken++
    if (sparticleInstance) {
        sparticleInstance.destroy()
        sparticleInstance = null
    }
    if (currentObjectUrl) {
        URL.revokeObjectURL(currentObjectUrl)
        currentObjectUrl = ''
    }
})
</script>

<template>
  <div class="fixed inset-0 -z-10 w-screen h-screen overflow-hidden bg-[#050505]">
    <div v-if="imgUrl" class="absolute inset-0">
      <img :src="imgUrl" class="w-full h-full object-cover" alt="">
      <div class="absolute inset-0 bg-gradient-to-b from-black/55 via-black/30 to-black/65" />
    </div>
    <div v-else class="absolute inset-0 gold-nebula-bg" />
    <div class="absolute inset-0 gold-grid-overlay opacity-40" />
    <div ref="starRef" class="absolute inset-0 pointer-events-none" :style="{ opacity: imgUrl ? 0.45 : 0.85 }" />
    <div class="absolute inset-0 stage-vignette pointer-events-none" />
  </div>
</template>

<style lang='scss' scoped>
.gold-nebula-bg {
    background:
        radial-gradient(ellipse 65% 48% at 50% 34%, rgba(150, 110, 20, 0.28) 0%, rgba(45, 34, 10, 0.18) 48%, transparent 78%),
        radial-gradient(ellipse 40% 35% at 15% 85%, rgba(120, 86, 12, 0.16) 0%, transparent 70%),
        radial-gradient(ellipse 40% 35% at 85% 85%, rgba(120, 86, 12, 0.16) 0%, transparent 70%),
        linear-gradient(180deg, #080705 0%, #0c0a06 50%, #050505 100%);
}

.gold-grid-overlay {
    background-image:
        linear-gradient(rgba(212, 175, 55, 0.06) 1px, transparent 1px),
        linear-gradient(90deg, rgba(212, 175, 55, 0.06) 1px, transparent 1px);
    background-size: 64px 64px;
    mask-image: radial-gradient(ellipse 70% 65% at 50% 50%, #000 25%, transparent 85%);
    -webkit-mask-image: radial-gradient(ellipse 70% 65% at 50% 50%, #000 25%, transparent 85%);
}

.stage-vignette {
    background: radial-gradient(ellipse 85% 80% at 50% 50%, transparent 55%, rgba(0, 0, 0, 0.68) 100%);
}
</style>
