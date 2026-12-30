import type { IPersonConfig } from '@/types/storeType'
import { v4 as uuidv4 } from 'uuid'

export const ALIAS_POOL = [
    '鸿运锦鲤', '天选之子', '福气满满', '金蟾送宝', '欧气爆棚', '财运亨通', '吉星高照', '乘风破浪',
    '万事如意', '心想事橙', '一夜暴富', '步步高升', '鹏程万里', '大展宏图', '花开富贵', '竹报平安',
    '星辰大海', '光芒万丈', '势不可挡', '旗开得胜', '马到成功', '功成名就', '前程似锦', '锦绣山河',
    '龙腾四海', '凤舞九天', '紫气东来', '瑞气盈门', '招财进宝', '日进斗金', '金玉满堂', '珠联璧合',
    '春风得意', '神采飞扬', '笑口常开', '好运连连', '喜从天降', '双喜临门', '三阳开泰', '四季平安',
    '五福临门', '六六大顺', '七星高照', '八方来财', '九九同心', '十全十美', '百事可乐', '千载难逢',
    '万里挑一', '万众瞩目', '一飞冲天', '一鸣惊人', '卓尔不群', '出类拔萃', '风华正茂', '意气风发',
    '顺风顺水', '安居乐业', '阖家幸福', '心想事成', '梦想成真', '未来可期', '人间清醒', '幸运满贯',
]

export const FUN_TAG_POOL = [
    '气氛组组长', '隐藏锦鲤', '今晚加鸡腿', '奶茶自由人', '快乐源泉', '欧皇本皇',
    '干饭冠军', '摸鱼宗师', '财运代言人', '幸运常驻', '福气担当', '好运搬运工',
    '全场焦点', '人间小太阳', '宝藏嘉宾', '神秘大咖', '天选打工人', '暴富预备役',
    '快乐星球', '锦鲤护体', '好运发射器', '福气收藏家', '喜气洋洋', '金手指本指',
]

const EASTER_BLESSING_POOL = [
    { label: '今晚加鸡腿', text: '主持人请带领全场为这位幸运儿鼓掌三秒！' },
    { label: '好运爆棚', text: '隐藏彩蛋掉落：接下来一年喝水都塞牙缝般走运（褒义）！' },
    { label: '欧皇附体', text: '建议立刻拍照合影，沾沾这份欧气！' },
    { label: '财运亨通', text: '恭喜解锁隐藏祝福：钱包鼓鼓，红包多多！' },
    { label: '快乐加倍', text: '彩蛋触发：快乐加倍，喜气翻倍！' },
]

export interface EasterEggInfo {
    egg: boolean
    isCodeRule: boolean
    label: string
    text: string
}

export function formatTicketCode(value: unknown): string {
    if (value === null || value === undefined) {
        return ''
    }
    const str = String(value).trim()
    if (/^\d+\.0$/.test(str)) {
        return str.slice(0, -2)
    }
    return str
}

export function hashString(input: string): number {
    let h = 5381
    for (let i = 0; i < input.length; i++) {
        h = ((h << 5) + h + input.charCodeAt(i)) >>> 0
    }
    return h
}

export function getAutoTicketAlias(uid: string | number): string {
    const code = formatTicketCode(uid) || '0'
    return ALIAS_POOL[hashString(code) % ALIAS_POOL.length]
}

export function getFunTag(uid: string | number): string {
    const code = formatTicketCode(uid) || '0'
    return FUN_TAG_POOL[hashString(`${code}-tag`) % FUN_TAG_POOL.length]
}

/**
 * 计算中奖券号的趣味彩蛋（仅在中奖名单确定后调用展示，绝不参与抽取与中奖概率）
 * @param allowRandomDrop 是否允许随机掉落祝福彩蛋；传 false 时只判定券号规律彩蛋
 */
export function getTicketEasterEgg(uid: string | number, allowRandomDrop = true): EasterEggInfo {
    const code = formatTicketCode(uid)
    const digits = code.replace(/\D/g, '')

    if (digits.length >= 2 && /^(\d)\1+$/.test(digits)) {
        const last = digits.slice(-3)
        if (last === '888' || digits === '8888') {
            return { egg: true, isCodeRule: true, label: '黄金万两', text: `券号 ${code} 触发豹子号彩蛋「八方来财 · 黄金万两」` }
        }
        if (last === '666') {
            return { egg: true, isCodeRule: true, label: '六六大顺', text: `券号 ${code} 触发豹子号彩蛋「六六大顺 · 万事顺遂」` }
        }
        return { egg: true, isCodeRule: true, label: '天选豹子号', text: `券号 ${code} 触发隐藏豹子号彩蛋「大吉大利」` }
    }

    if (digits.endsWith('888') && digits.length > 3) {
        return { egg: true, isCodeRule: true, label: '黄金万两', text: `券号 ${code} 尾号 888，触发「黄金万两」彩蛋` }
    }

    if ((digits.length === 3 || digits.length === 4) && /^[0-9]+$/.test(digits)) {
        let isStraight = true
        for (let i = 1; i < digits.length; i++) {
            if (Number(digits[i]) !== Number(digits[i - 1]) + 1) {
                isStraight = false
                break
            }
        }
        if (isStraight) {
            return { egg: true, isCodeRule: true, label: '顺子吉兆', text: `券号 ${code} 是连号顺子，触发「一路顺风」彩蛋` }
        }
    }

    if (allowRandomDrop && Math.random() < 0.12) {
        const item = EASTER_BLESSING_POOL[Math.floor(Math.random() * EASTER_BLESSING_POOL.length)]
        return { egg: true, isCodeRule: false, label: item.label, text: `券号 ${code} 掉落随机彩蛋：${item.text}` }
    }

    return { egg: false, isCodeRule: false, label: '', text: '' }
}

export interface BuildTicketOptions {
    startNo: number
    endNo: number
    padLength?: number
    excludeCodes?: string[]
    excludeDigits?: string[]
    aliasMode?: 'alias' | 'guest'
}

export function buildTicketPersons(options: BuildTicketOptions): IPersonConfig[] {
    const { startNo, endNo, padLength = 0, excludeCodes = [], excludeDigits = [], aliasMode = 'alias' } = options
    const excludeSet = new Set(excludeCodes.map(c => formatTicketCode(c).replace(/^0+/, '') || '0'))
    const excludeDigitList = excludeDigits.map(d => d.trim()).filter(Boolean)
    const list: IPersonConfig[] = []
    const baseTime = Date.now()

    for (let n = startNo; n <= endNo; n++) {
        const rawCode = String(n)
        if (excludeSet.has(rawCode) || excludeDigitList.some(d => rawCode.includes(d))) {
            continue
        }
        const code = padLength > 0 ? rawCode.padStart(padLength, '0') : rawCode
        const name = aliasMode === 'guest' ? `嘉宾 ${code}` : getAutoTicketAlias(code)
        list.push({
            id: uuidv4() as unknown as number,
            uuid: uuidv4(),
            uid: code,
            name,
            department: '抽奖券',
            identity: getFunTag(code),
            avatar: '',
            isWin: false,
            x: list.length + 1,
            y: 1,
            createTime: new Date(baseTime + list.length).toISOString(),
            updateTime: new Date(baseTime + list.length).toISOString(),
            prizeName: [],
            prizeId: [],
            prizeTime: [],
        })
    }
    return list
}

export function buildTicketPersonsFromCodes(codes: Array<string | number>): IPersonConfig[] {
    const baseTime = Date.now()
    const result: IPersonConfig[] = []
    for (const raw of codes) {
        const code = formatTicketCode(raw)
        if (!code) {
            continue
        }
        result.push({
            id: uuidv4() as unknown as number,
            uuid: uuidv4(),
            uid: code,
            name: getAutoTicketAlias(code),
            department: '抽奖券',
            identity: getFunTag(code),
            avatar: '',
            isWin: false,
            x: result.length + 1,
            y: 1,
            createTime: new Date(baseTime + result.length).toISOString(),
            updateTime: new Date(baseTime + result.length).toISOString(),
            prizeName: [],
            prizeId: [],
            prizeTime: [],
        })
    }
    return result
}
