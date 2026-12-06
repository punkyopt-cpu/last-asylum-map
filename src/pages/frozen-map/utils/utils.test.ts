import {describe, expect, it} from 'vitest'

import {FROZEN_ERA_NODES, TOP_15_ALLIANCES} from '../model/frozenEraSeed'
import {parsePlanSnapshot} from '../model/repository'
import {applyNodeOverrides, computeAllianceStats} from './utils'

describe('Frozen Era square map & Top-15 Server #43', () => {
    it('содержит 169 квадратных территорий без турелей, с названиями, уровнями, бафами и сопротивлением', () => {
        const royal = FROZEN_ERA_NODES.filter((n) => n.kind === 'royal_city')
        const regular = FROZEN_ERA_NODES.filter((n) => n.kind === 'city' || n.kind === 'stronghold')
        const withTerritories = FROZEN_ERA_NODES.filter((n) => n.territoryPolygon.length > 0)

        expect(FROZEN_ERA_NODES).toHaveLength(169)
        expect(royal).toHaveLength(1)
        expect(regular).toHaveLength(168)
        expect(withTerritories).toHaveLength(169)

        for (const node of withTerritories) {
            expect(node.name.length).toBeGreaterThan(0)
            expect(node.production.length).toBeGreaterThan(0)
            expect(node.requiredResistance.length).toBeGreaterThan(0)
            expect(node.level).toBeGreaterThanOrEqual(1)
        }

        const countsByLevel = new Map<number, number>()
        for (const node of regular) {
            countsByLevel.set(node.level, (countsByLevel.get(node.level) ?? 0) + 1)
        }
        expect(countsByLevel.get(1)).toBe(48)
        expect(countsByLevel.get(2)).toBe(40)
        expect(countsByLevel.get(3)).toBe(32)
        expect(countsByLevel.get(4)).toBe(24)
        expect(countsByLevel.get(5)).toBe(16)
        expect(countsByLevel.get(6)).toBe(8)
    })

    it('содержит фиксированный список Топ-15 альянсов сервера #43', () => {
        expect(TOP_15_ALLIANCES).toHaveLength(15)
        expect(TOP_15_ALLIANCES[0]).toMatchObject({rank: 1, tag: 'MMP', name: 'ГРУППИРОВКА'})
        expect(TOP_15_ALLIANCES[14]).toMatchObject({rank: 15, tag: 'KIL', name: 'Re:Born'})
    })

    it('корректно считает статистику и связность цепочек от Lv.1', () => {
        const lv1 = FROZEN_ERA_NODES.find(
            (n) => n.level === 1 && n.neighbors.some((id) => id.startsWith('lv2-')),
        )
        expect(lv1).toBeDefined()
        const linkedLv2Id = lv1?.neighbors.find((id) => id.startsWith('lv2-'))
        expect(linkedLv2Id).toBeDefined()
        const isolatedLv6 = FROZEN_ERA_NODES.find((n) => n.level === 6)
        expect(isolatedLv6).toBeDefined()

        const assignments: Record<string, string> = {
            [lv1!.id]: 'ally-1',
            [linkedLv2Id!]: 'ally-1',
            [isolatedLv6!.id]: 'ally-1',
        }

        const stats = computeAllianceStats(TOP_15_ALLIANCES, FROZEN_ERA_NODES, assignments)
        expect(stats['ally-1'].totalNodes).toBe(3)
        expect(stats['ally-1'].hasLevel6City).toBe(true)
        expect(stats['ally-1'].disconnectedNodeIds).toEqual([isolatedLv6!.id])
    })

    it('применяет пользовательские правки названия, бафа и сопротивления города', () => {
        const updated = applyNodeOverrides(FROZEN_ERA_NODES, {
            'royal-city': {
                name: 'Цитадель Севера',
                production: '+500 Кристаллов/ч · Баф +20%',
                requiredResistance: '18 000 RES',
            },
        })
        const royal = updated.find((n) => n.id === 'royal-city')
        expect(royal?.name).toBe('Цитадель Севера')
        expect(royal?.production).toBe('+500 Кристаллов/ч · Баф +20%')
        expect(royal?.requiredResistance).toBe('18 000 RES')
    })

    it('отклоняет некорректный JSON снимка плана', () => {
        expect(parsePlanSnapshot(null)).toBeNull()
        expect(parsePlanSnapshot({version: 99})).toBeNull()
    })
})
