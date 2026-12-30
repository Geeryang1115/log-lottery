export interface TicketExcludeRules {
    excludeCodes: string[]
    excludeDigits: string[]
}

export const TICKET_EXCLUDE_STORAGE_KEY = 'ticketExcludeRules'

function cleanList(arr?: string[]): string[] {
    return Array.from(new Set((arr || []).map(s => String(s).trim()).filter(Boolean)))
}

export function normalizeExcludeRules(rules?: Partial<TicketExcludeRules> | null): TicketExcludeRules {
    return {
        excludeCodes: cleanList(rules?.excludeCodes),
        excludeDigits: cleanList(rules?.excludeDigits),
    }
}

function stripLeadingZeros(code: unknown): string {
    let str = code === null || code === undefined ? '' : String(code).trim()
    if (/^\d+\.0$/.test(str)) {
        str = str.slice(0, -2)
    }
    return str.replace(/^0+/, '') || '0'
}

export function isTicketExcluded(uid: unknown, excludeCodes: string[] = [], excludeDigits: string[] = []): boolean {
    if (!excludeCodes.length && !excludeDigits.length) {
        return false
    }
    const raw = stripLeadingZeros(uid)
    if (excludeCodes.some(c => stripLeadingZeros(c) === raw)) {
        return true
    }
    return excludeDigits.some((d) => {
        const token = String(d).trim()
        return token.length > 0 && raw.includes(token)
    })
}

export function filterExcludedPersons<T extends { uid: unknown }>(persons: T[], excludeCodes: string[] = [], excludeDigits: string[] = []): T[] {
    if (!excludeCodes.length && !excludeDigits.length) {
        return persons
    }
    return persons.filter(p => !isTicketExcluded(p.uid, excludeCodes, excludeDigits))
}

export function loadExcludeRules(): TicketExcludeRules {
    try {
        if (typeof localStorage !== 'undefined') {
            const raw = localStorage.getItem(TICKET_EXCLUDE_STORAGE_KEY)
            if (raw) {
                return normalizeExcludeRules(JSON.parse(raw))
            }
        }
    }
    catch {
        // ignore storage parse errors
    }
    return { excludeCodes: [], excludeDigits: [] }
}
