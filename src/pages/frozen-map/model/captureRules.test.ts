import {describe, expect, it} from 'vitest'

import {
    ALLIANCE_TERRITORY_LIMITS,
    computeAdjacencyViolations,
    formatUnlockCountdown,
    FURNACE_RESISTANCE_BY_LEVEL,
    getFurnaceRequirement,
    getLevelUnlockStatus,
    hasValidCaptureAdjacency,
    parseResistanceValue,
} from './captureRules'
import {FROZEN_ERA_NODES} from './frozenEraSeed'

describe('captureRules: Пылающая печь 1–30, раскопки цитаделей и касание Lv.2+', () => {
    it('содержит точную шкалу сопротивления печи для уровней 1–30', () => {
        expect(FURNACE_RESISTANCE_BY_LEVEL[1]).toBe(100)
        expect(FURNACE_RESISTANCE_BY_LEVEL[5]).toBe(500)
        expect(FURNACE_RESISTANCE_BY_LEVEL[6]).toBe(750)
        expect(FURNACE_RESISTANCE_BY_LEVEL[15]).toBe(3000)
        expect(FURNACE_RESISTANCE_BY_LEVEL[16]).toBe(3400)
        expect(FURNACE_RESISTANCE_BY_LEVEL[20]).toBe(5000)
        expect(FURNACE_RESISTANCE_BY_LEVEL[21]).toBe(5500)
        expect(FURNACE_RESISTANCE_BY_LEVEL[29]).toBe(9500)
        expect(FURNACE_RESISTANCE_BY_LEVEL[30]).toBe(10250)
    })

    it('правильно вычисляет уровень печи для всех уровней раскопок и городов', () => {
        expect(parseResistanceValue('10.5к')).toBe(10500)
        expect(parseResistanceValue('9 500 RES')).toBe(9500)
        expect(parseResistanceValue('Без сопротивления')).toBe(0)

        expect(getFurnaceRequirement('city', 'Без сопротивления').minFurnaceLevel).toBeNull()
        const lv1 = getFurnaceRequirement('stronghold', '4 000 RES')
        expect(lv1.minFurnaceLevel).toBe(18)
        expect(lv1.riskyMinRes).toBe(3750)
        expect(lv1.riskyFurnaceLevel).toBe(17)
        expect(lv1.riskyLabel).toContain('большими потерями')

        expect(getFurnaceRequirement('stronghold', '6 000 RES').minFurnaceLevel).toBe(22)
        expect(getFurnaceRequirement('stronghold', '8 000 RES').minFurnaceLevel).toBe(26)
        expect(getFurnaceRequirement('stronghold', '9 500 RES').minFurnaceLevel).toBe(29)
        expect(getFurnaceRequirement('stronghold', '10 000 RES').minFurnaceLevel).toBe(30)

        const lv6 = getFurnaceRequirement('stronghold', '10 500 RES')
        expect(lv6.minFurnaceLevel).toBe(30)
        expect(lv6.deficitAtMaxFurnace).toBe(250)
        expect(lv6.riskyMinRes).toBe(10250)
        expect(lv6.riskyFurnaceLevel).toBe(30)
    })

    it('проверяет правило касания: Lv.1 всегда валиден, Lv.2+ требует соседа (и поддерживает режим диагонали)', () => {
        const cornerLv1 = FROZEN_ERA_NODES.find((n) => n.id === 'lv1-c1-r1')!
        const diagLv2 = FROZEN_ERA_NODES.find((n) => n.id === 'lv2-c2-r2')!
        const sideLv1 = FROZEN_ERA_NODES.find((n) => n.id === 'lv1-c2-r1')!

        // Lv.1 у края всегда валиден
        expect(hasValidCaptureAdjacency(cornerLv1, 'ally-1', {}, FROZEN_ERA_NODES, false)).toBe(
            true,
        )

        // Только угол (c1,r1) занят -> для (c2,r2) нет прямого касания, но есть диагональное!
        const onlyCorner = {[cornerLv1.id]: 'ally-1', [diagLv2.id]: 'ally-1'}
        expect(
            hasValidCaptureAdjacency(diagLv2, 'ally-1', onlyCorner, FROZEN_ERA_NODES, false),
        ).toBe(false)
        expect(
            hasValidCaptureAdjacency(diagLv2, 'ally-1', onlyCorner, FROZEN_ERA_NODES, true),
        ).toBe(true)

        const violations = computeAdjacencyViolations(FROZEN_ERA_NODES, onlyCorner, false)
        expect(violations.has(diagLv2.id)).toBe(true)
        expect(violations.has(cornerLv1.id)).toBe(false)

        // Добавляем прямого соседа (c2,r1) -> касание стороной появилось
        const withSide = {...onlyCorner, [sideLv1.id]: 'ally-1'}
        expect(hasValidCaptureAdjacency(diagLv2, 'ally-1', withSide, FROZEN_ERA_NODES, false)).toBe(
            true,
        )
    })

    it('блокирует уровни Lv.3+ до даты их открытия и разблокирует на будущие дни плана', () => {
        const baseNowMs = Date.parse('2026-12-08T00:36:44+03:00')

        // Lv.1 и Lv.2 открыты сразу
        expect(getLevelUnlockStatus(1, '2026-12-08', baseNowMs).isLockedForDay).toBe(false)
        expect(getLevelUnlockStatus(2, '2026-12-08', baseNowMs).isLockedForDay).toBe(false)

        // На 2026-12-08 уровни 3..7 заблокированы с точными таймерами
        const lv3Today = getLevelUnlockStatus(3, '2026-12-08', baseNowMs)
        expect(lv3Today.isLockedForDay).toBe(true)
        expect(lv3Today.remainingLabel).toBe('1д 16ч 26м')
        expect(lv3Today.unlockDateIso).toBe('2026-12-09')

        expect(getLevelUnlockStatus(4, '2026-12-08', baseNowMs).remainingLabel).toBe('4д 16ч 26м')
        expect(getLevelUnlockStatus(5, '2026-12-08', baseNowMs).remainingLabel).toBe('8д 16ч 26м')
        expect(getLevelUnlockStatus(6, '2026-12-08', baseNowMs).remainingLabel).toBe('11д 16ч 26м')
        expect(getLevelUnlockStatus(7, '2026-12-08', baseNowMs).remainingLabel).toBe('19д 16ч 26м')

        // На день открытия Lv.3 (2026-12-09) Lv.3 доступен для планирования, а Lv.4 ещё закрыт
        expect(getLevelUnlockStatus(3, '2026-12-09', baseNowMs).isLockedForDay).toBe(false)
        expect(getLevelUnlockStatus(3, '2026-12-09', baseNowMs).isCurrentlyLocked).toBe(true)
        expect(getLevelUnlockStatus(4, '2026-12-09', baseNowMs).isLockedForDay).toBe(true)

        // Цитадели (stronghold) ограничиваются сопротивлением печи, а не таймером открытия
        expect(getLevelUnlockStatus(3, '2026-12-08', baseNowMs, 'stronghold').isLockedForDay).toBe(
            false,
        )
        expect(getLevelUnlockStatus(6, '2026-12-08', baseNowMs, 'stronghold').isLockedForDay).toBe(
            false,
        )
        expect(getLevelUnlockStatus(7, '2026-12-08', baseNowMs, 'royal_city').isLockedForDay).toBe(
            true,
        )

        // После наступления реального времени открытия Lv.3 открыт на любом дне
        const afterLv3Ms = Date.parse('2026-12-09T17:05:00+03:00')
        expect(getLevelUnlockStatus(3, '2026-12-08', afterLv3Ms).isLockedForDay).toBe(false)
        expect(formatUnlockCountdown(0)).toBe('0м')
        expect(ALLIANCE_TERRITORY_LIMITS).toEqual({maxCities: 6, maxStrongholds: 4})
    })
})
