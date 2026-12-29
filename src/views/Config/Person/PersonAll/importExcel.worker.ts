import * as XLSX from 'xlsx'
import { addOtherInfo } from '@/utils'
import { buildTicketPersonsFromCodes, formatTicketCode, getAutoTicketAlias } from '@/utils/ticketAlias'

interface WorkerMessage {
    type: 'start' | 'stop' | 'reset'
    data: any
    templateData: any
}

let allData: any[] = []

function headersEqual(template: string[], actual: string[]): boolean {
    return template.length >= actual.length
      && actual.some(item => template.includes(item))
}

function postError(message: string) {
    globalThis.postMessage({
        type: 'error',
        data: null,
        message,
    })
}

// 识别纯券号 Excel：单列纯数字编码（表头可为「券号/编号/号码/uid」或直接为号码）
function extractPureTicketCodes(rawRows: any[][]): Array<string | number> | null {
    const nonEmpty = rawRows.filter(r => Array.isArray(r) && r.some(c => c !== undefined && c !== null && String(c).trim() !== ''))
    if (!nonEmpty.length) {
        return null
    }
    const codes: Array<string | number> = []
    for (let i = 0; i < nonEmpty.length; i++) {
        const first = nonEmpty[i][0]
        const str = formatTicketCode(first)
        if (i === 0 && str && !/\d/.test(str) && /券号|编号|编码|号码|number|no\.?|uid|code/i.test(str)) {
            continue
        }
        if (!str || !/^[0-9]+$/.test(str)) {
            return null
        }
        codes.push(str)
    }
    return codes.length ? codes : null
}

globalThis.onmessage = async (e: MessageEvent<WorkerMessage>) => {
    switch (e.data.type) {
        case 'start':
        {
            const fileData = e.data.data
            const templateData = e.data.templateData

            const workBook = XLSX.read(fileData, { type: 'binary', cellDates: true })
            const workSheet = workBook.Sheets[workBook.SheetNames[0]]
            const excelData: object[] = XLSX.utils.sheet_to_json(workSheet)

            const templateWorkBook = XLSX.read(templateData, { type: 'array', cellDates: true })
            const templateWorkSheet = templateWorkBook.Sheets[templateWorkBook.SheetNames[0]]
            const templateExcelData: object[] = XLSX.utils.sheet_to_json(templateWorkSheet)

            const templateHeader = templateExcelData[0] ? Object.keys(templateExcelData[0]) : []
            const header = excelData[0] ? Object.keys(excelData[0]) : []

            if (excelData.length > 0 && headersEqual(templateHeader, header)) {
                allData = addOtherInfo(excelData)
                allData.forEach((item: any, idx: number) => {
                    item.uid = formatTicketCode(item.uid) || String(idx + 1)
                    item.name = item.name !== undefined && item.name !== null && String(item.name).trim() !== ''
                        ? String(item.name).trim()
                        : getAutoTicketAlias(item.uid)
                    item.department = item.department ?? ''
                    item.identity = item.identity ?? ''
                    item.avatar = item.avatar || ''
                })
                globalThis.postMessage({
                    type: 'done',
                    data: allData,
                    message: '读取完成',
                })
                return
            }

            const rawRows: any[][] = XLSX.utils.sheet_to_json(workSheet, { header: 1 })
            const codes = extractPureTicketCodes(rawRows)
            if (codes) {
                allData = buildTicketPersonsFromCodes(codes)
                globalThis.postMessage({
                    type: 'done',
                    data: allData,
                    message: '读取完成（券号模式自动附名）',
                })
                return
            }

            postError('not right template')
            break
        }
        default:
            globalThis.postMessage({
                type: 'fail',
                data: null,
                message: '读取失败',
            })
            break
    }
}
