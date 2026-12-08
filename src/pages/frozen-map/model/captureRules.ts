import type {MapNode, MapNodeKind, MapNodeLevel} from './types'

/**
 * Лимиты удержания территорий на один альянс в Frozen Era.
 * Королевский город (Lv.7, `royal_city`) в эти лимиты не входит.
 */
export const ALLIANCE_TERRITORY_LIMITS = {
    maxCities: 6,
    maxStrongholds: 4,
} as const

/**
 * Время открытия уровней территорий Frozen Era (Сервер #43, МСК UTC+3).
 * Lv.1 и Lv.2 открыты со старта (null).
 * Отсчёт от 2026-12-08 00:36:44 МСК:
 * - Lv.3: +1д 16ч 26м -> 09.12.2026 17:02:44 МСК
 * - Lv.4: +4д 16ч 26м -> 12.12.2026 17:02:44 МСК
 * - Lv.5: +8д 16ч 26м -> 16.12.2026 17:02:44 МСК
 * - Lv.6: +11д 16ч 26м -> 19.12.2026 17:02:44 МСК
 * - Lv.7 (Королевский город): +19д 16ч 26м -> 27.12.2026 17:02:44 МСК
 */
export const LEVEL_UNLOCK_TIMESTAMPS: Readonly<Record<MapNodeLevel, string | null>> = {
    1: null,
    2: null,
    3: '2026-12-09T17:02:44+03:00',
    4: '2026-12-12T17:02:44+03:00',
    5: '2026-12-16T17:02:44+03:00',
    6: '2026-12-19T17:02:44+03:00',
    7: '2026-12-27T17:02:44+03:00',
}

export interface LevelUnlockStatus {
    /** Заблокирован ли уровень для выбора на текущем просматриваемом дне плана */
    isLockedForDay: boolean
    /** Заблокирован ли уровень в реальном времени прямо сейчас */
    isCurrentlyLocked: boolean
    /** ISO-дата открытия уровня (`YYYY-MM-DD`) или null для Lv.1–Lv.2 */
    unlockDateIso: string | null
    /** Человекочитаемая дата открытия (например, `09.12 17:03 МСК`) */
    unlockDateLabel: string | null
    /** Остаток времени до открытия от `nowMs` (например, `1д 16ч 26м`) или null, если уже открыт */
    remainingLabel: string | null
}

/**
 * Форматирует длительность в миллисекундах в компактную строку `Xд Yч Zм`.
 */
export function formatUnlockCountdown(remainingMs: number): string {
    if (remainingMs <= 0) return '0м'
    const totalMinutes = Math.ceil(remainingMs / 60_000)
    const days = Math.floor(totalMinutes / (60 * 24))
    const hours = Math.floor((totalMinutes % (60 * 24)) / 60)
    const minutes = totalMinutes % 60

    const parts: string[] = []
    if (days > 0) parts.push(`${days}д`)
    if (hours > 0 || days > 0) parts.push(`${hours}ч`)
    parts.push(`${minutes}м`)
    return parts.join(' ')
}

function formatMskDateLabel(isoTimestamp: string): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(isoTimestamp)
    if (!match) return isoTimestamp
    const [, , month, day, hour, minute] = match
    return `${day}.${month} ${hour}:${minute} МСК`
}

/**
 * Возвращает статус блокировки уровня территории для выбранного дня плана (`activeDateIso`)
 * и реального времени (`nowMs`).
 * Блокировка по таймеру действует только на города (`city`) и Королевский город (`royal_city`);
 * цитадели (`stronghold`) ограничиваются сопротивлением Пылающей печи и таймером не блокируются.
 */
export function getLevelUnlockStatus(
    level: MapNodeLevel,
    activeDateIso: string,
    nowMs = Date.now(),
    kind: MapNodeKind = 'city',
): LevelUnlockStatus {
    const unlockIso = kind === 'stronghold' ? null : LEVEL_UNLOCK_TIMESTAMPS[level]
    if (!unlockIso) {
        return {
            isLockedForDay: false,
            isCurrentlyLocked: false,
            unlockDateIso: null,
            unlockDateLabel: null,
            remainingLabel: null,
        }
    }

    const unlockMs = Date.parse(unlockIso)
    const unlockDateIso = unlockIso.slice(0, 10)
    const remainingMs = unlockMs - nowMs
    const isCurrentlyLocked = remainingMs > 0
    const isLockedForDay = isCurrentlyLocked && activeDateIso < unlockDateIso

    return {
        isLockedForDay,
        isCurrentlyLocked,
        unlockDateIso,
        unlockDateLabel: formatMskDateLabel(unlockIso),
        remainingLabel: isCurrentlyLocked ? formatUnlockCountdown(remainingMs) : null,
    }
}

/**
 * Таблица сопротивления Пылающей печи по уровням (1–30):
 * 1–5: шаг +100 (100..500)
 * 6–15: шаг +250 (750..3000)
 * 16–20: шаг +400 (3400..5000)
 * 21–29: шаг +500 (5500..9500)
 * 30: 10250
 */
export const FURNACE_RESISTANCE_BY_LEVEL: Readonly<Record<number, number>> = {
    1: 100,
    2: 200,
    3: 300,
    4: 400,
    5: 500,
    6: 750,
    7: 1000,
    8: 1250,
    9: 1500,
    10: 1750,
    11: 2000,
    12: 2250,
    13: 2500,
    14: 2750,
    15: 3000,
    16: 3400,
    17: 3800,
    18: 4200,
    19: 4600,
    20: 5000,
    21: 5500,
    22: 6000,
    23: 6500,
    24: 7000,
    25: 7500,
    26: 8000,
    27: 8500,
    28: 9000,
    29: 9500,
    30: 10250,
}

/**
 * Требуемое сопротивление для раскопок цитаделей (Strongholds) по уровням 1–6.
 */
export const STRONGHOLD_RESISTANCE_BY_LEVEL: Readonly<Record<number, number>> = {
    1: 4000,
    2: 6000,
    3: 8000,
    4: 9500,
    5: 10000,
    6: 10500,
}

export interface FurnaceRequirementInfo {
    /** Числовое значение сопротивления (0 — сопротивление не требуется) */
    requiredRes: number
    /** Минимальный уровень печи (1..30) для чистого пробития, либо null если печь не требуется */
    minFurnaceLevel: number | null
    /** Сопротивление, которое даёт указанный уровень печи */
    furnaceRes: number | null
    /** Сколько не хватает даже при печи 30 ур. (0, если печь покрывает требование) */
    deficitAtMaxFurnace: number
    /** Минимальный порог сопротивления для попытки с большими потерями (requiredRes - 250) */
    riskyMinRes: number | null
    /** Минимальный уровень печи (1..30), попадающий в окно -250 RES (если есть) */
    riskyFurnaceLevel: number | null
    /** Краткая человекочитаемая подсказка для UI */
    label: string
    /** Подсказка про окно -250 RES с большими потерями */
    riskyLabel: string | null
}

/**
 * Форматирует числовое сопротивление в читаемую строку (например, `9 500 RES`).
 */
export function formatResistance(value: number): string {
    return `${value.toLocaleString('ru-RU')} RES`
}

/**
 * Извлекает числовое значение сопротивления из текстовой строки
 * (поддерживает форматы `9500`, `9 500 RES`, `10.5к`, `10,5k`, `Без сопротивления`).
 */
export function parseResistanceValue(raw: string): number {
    const normalized = raw.trim().toLowerCase()
    if (!normalized || normalized.includes('без сопротив')) return 0

    const kMatch = /(\d+(?:[.,]\d+)?)\s*[кk]/i.exec(normalized)
    if (kMatch) {
        const num = Number(kMatch[1].replace(',', '.'))
        return Number.isFinite(num) ? Math.round(num * 1000) : 0
    }

    const digitsMatch = /(\d[\d\s]*)/.exec(normalized)
    if (digitsMatch) {
        const num = Number(digitsMatch[1].replace(/\s+/g, ''))
        return Number.isFinite(num) ? num : 0
    }

    return 0
}

/**
 * Вычисляет минимальный уровень Пылающей печи (1–30), необходимый для пробития
 * сопротивления раскопки цитадели или города.
 */
export function getFurnaceRequirement(
    kind: MapNodeKind,
    requiredResistanceText: string,
): FurnaceRequirementInfo {
    const requiredRes = parseResistanceValue(requiredResistanceText)

    if (
        requiredRes <= 0 ||
        (kind === 'city' && requiredResistanceText.toLowerCase().includes('без'))
    ) {
        return {
            requiredRes: 0,
            minFurnaceLevel: null,
            furnaceRes: null,
            deficitAtMaxFurnace: 0,
            riskyMinRes: null,
            riskyFurnaceLevel: null,
            label: 'Печь не требуется (без сопротивления)',
            riskyLabel: null,
        }
    }

    const riskyMinRes = Math.max(0, requiredRes - 250)
    let riskyFurnaceLevel: number | null = null
    for (let level = 1; level <= 30; level++) {
        const res = FURNACE_RESISTANCE_BY_LEVEL[level]
        if (res >= riskyMinRes && res < requiredRes) {
            riskyFurnaceLevel = level
            break
        }
    }

    const riskyLabel = riskyFurnaceLevel
        ? `От ${riskyMinRes.toLocaleString('ru-RU')} RES (печь ${riskyFurnaceLevel} ур. · ${FURNACE_RESISTANCE_BY_LEVEL[riskyFurnaceLevel].toLocaleString('ru-RU')}): можно пробовать, но с большими потерями`
        : `При сопротивлении от ${riskyMinRes.toLocaleString('ru-RU')} RES (−250 от босса) можно пробовать, но с большими потерями`

    for (let level = 1; level <= 30; level++) {
        const res = FURNACE_RESISTANCE_BY_LEVEL[level]
        if (res >= requiredRes) {
            return {
                requiredRes,
                minFurnaceLevel: level,
                furnaceRes: res,
                deficitAtMaxFurnace: 0,
                riskyMinRes,
                riskyFurnaceLevel,
                label: `Печь ${level}+ ур. (${res.toLocaleString('ru-RU')} RES)`,
                riskyLabel,
            }
        }
    }

    const maxRes = FURNACE_RESISTANCE_BY_LEVEL[30]
    const deficit = requiredRes - maxRes
    return {
        requiredRes,
        minFurnaceLevel: 30,
        furnaceRes: maxRes,
        deficitAtMaxFurnace: deficit,
        riskyMinRes,
        riskyFurnaceLevel,
        label: `Печь 30 ур. (${maxRes.toLocaleString('ru-RU')}) + ${deficit.toLocaleString('ru-RU')} RES доп. бафом`,
        riskyLabel,
    }
}

/**
 * Проверяет, имеет ли конкретный узел допустимое касание с территорией указанного альянса:
 * - Lv.1 всегда допустим (касание внешнего края карты);
 * - Lv.2+ (включая Королевский город) требует касания хотя бы с одной соседней клеткой того же альянса.
 */
export function hasValidCaptureAdjacency(
    node: MapNode,
    allianceId: string,
    assignments: Record<string, string>,
    allNodes: readonly MapNode[],
    allowDiagonal = false,
): boolean {
    if (node.level === 1) return true

    // Быстрая проверка по предрасчитанным ортогональным соседям
    for (const neighborId of node.neighbors) {
        if (assignments[neighborId] === allianceId) {
            return true
        }
    }

    if (!allowDiagonal) return false

    // Опциональная проверка диагонального касания (клетка 13×13, шаг ~76.9 по X и Y)
    const maxDiagStep = 1000 / 13 + 12
    for (const candidate of allNodes) {
        if (candidate.id === node.id) continue
        if (assignments[candidate.id] !== allianceId) continue
        const dx = Math.abs(candidate.x - node.x)
        const dy = Math.abs(candidate.y - node.y)
        if (dx <= maxDiagStep && dy <= maxDiagStep) {
            return true
        }
    }

    return false
}

/**
 * Возвращает множество `nodeId` всех назначенных клеток Lv.2+, у которых нет
 * допустимого касания с соседней территорией своего альянса.
 */
export function computeAdjacencyViolations(
    nodes: readonly MapNode[],
    assignments: Record<string, string>,
    allowDiagonal = false,
): Set<string> {
    const violations = new Set<string>()
    for (const node of nodes) {
        const owner = assignments[node.id]
        if (!owner) continue
        if (!hasValidCaptureAdjacency(node, owner, assignments, nodes, allowDiagonal)) {
            violations.add(node.id)
        }
    }
    return violations
}
