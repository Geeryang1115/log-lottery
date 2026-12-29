<script setup lang='ts'>
import type { IFileData } from '../FileUpload/type'
import type { IImage } from '@/types/storeType'
import localforage from 'localforage'
import { onMounted, ref, watch } from 'vue'
import fallbackImage from '@/assets/images/prize-1.svg'

interface IProps {
    imgItem: IImage
}
const props = defineProps<IProps>()
const imageDbStore = localforage.createInstance({
    name: 'imgStore',
})

const imgUrl = ref('')

async function getImageStoreItem(item: IImage): Promise<string> {
    if (!item || !item.url) {
        return fallbackImage
    }
    if (item.url === 'Storage') {
        const key = item.id
        const imageData = await imageDbStore.getItem<IFileData>(key)
        if (imageData?.data) {
            return URL.createObjectURL(imageData.data as Blob)
        }
        return fallbackImage
    }
    return item.url as string
}

function onImgError() {
    if (imgUrl.value !== fallbackImage) {
        imgUrl.value = fallbackImage
    }
}

async function loadImage() {
    imgUrl.value = await getImageStoreItem(props.imgItem)
}

watch(() => props.imgItem, loadImage, { deep: true })
onMounted(loadImage)
</script>

<template>
  <img :src="imgUrl" alt="Image" class="object-cover h-full rounded-xl" @error="onImgError">
</template>

<style lang='scss' scoped>

</style>
