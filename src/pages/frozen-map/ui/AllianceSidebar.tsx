import {AlertTriangle, Crown, Flame, PanelLeftClose, PanelLeftOpen} from 'lucide-react'
import {useState} from 'react'

import {Badge} from '@/shared/ui/badge'
import {Button} from '@/shared/ui/button'
import {ScrollArea} from '@/shared/ui/scroll-area'

import {ALLIANCE_TERRITORY_LIMITS} from '../model/captureRules'
import type {Alliance} from '../model/types'
import type {AllianceStats} from '../utils/utils'

interface AllianceSidebarProps {
    alliances: readonly Alliance[]
    statsByAlliance: Record<string, AllianceStats>
    highlightAllianceId: string | null
    onToggleHighlight: (id: string | null) => void
}

/**
 * Сворачиваемая боковая панель фиксированного Топ-15 альянсов сервера #43:
 * показывает цвета, количество городов, доход кристаллов и фильтрует территории по клику.
 */
export function AllianceSidebar({
    alliances,
    statsByAlliance,
    highlightAllianceId,
    onToggleHighlight,
}: AllianceSidebarProps) {
    const [collapsed, setCollapsed] = useState(
        () => typeof window !== 'undefined' && window.innerWidth < 1024,
    )

    if (collapsed) {
        return (
            <aside className="border-border/80 bg-card/80 flex h-full w-12 shrink-0 flex-col items-center rounded-xl border py-2">
                <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-8"
                    onClick={() => setCollapsed(false)}
                    aria-label="Развернуть список альянсов"
                    title="Развернуть список альянсов"
                >
                    <PanelLeftOpen className="size-4" />
                </Button>
                <div className="mt-2 flex flex-1 flex-col items-center gap-1.5 overflow-y-auto px-1">
                    {alliances.map((alliance) => {
                        const isHighlighted = highlightAllianceId === alliance.id
                        return (
                            <button
                                key={alliance.id}
                                type="button"
                                title={`${alliance.rank}. [${alliance.tag}] ${alliance.name}`}
                                aria-label={`${alliance.rank}. [${alliance.tag}] ${alliance.name}`}
                                onClick={() =>
                                    onToggleHighlight(isHighlighted ? null : alliance.id)
                                }
                                className={`size-5 shrink-0 rounded-sm border transition-transform ${
                                    isHighlighted
                                        ? 'scale-115 border-white ring-1 ring-white/50'
                                        : 'border-white/25 hover:scale-110'
                                }`}
                                style={{backgroundColor: alliance.color}}
                            />
                        )
                    })}
                </div>
            </aside>
        )
    }

    return (
        <aside className="border-border/80 bg-card/80 flex h-full min-h-0 w-72 shrink-0 flex-col overflow-hidden rounded-xl border">
            <div className="border-border/70 flex items-center justify-between border-b px-3 py-2.5">
                <div className="min-w-0">
                    <h2 className="text-sm font-semibold">Топ-15 · Сервер #43</h2>
                    <p className="text-muted-foreground text-xs">Клик — фильтр территорий</p>
                </div>
                <div className="flex items-center gap-1">
                    {highlightAllianceId && (
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs"
                            onClick={() => onToggleHighlight(null)}
                        >
                            Все
                        </Button>
                    )}
                    <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="size-7"
                        onClick={() => setCollapsed(true)}
                        aria-label="Свернуть список альянсов"
                        title="Свернуть список альянсов"
                    >
                        <PanelLeftClose className="size-4" />
                    </Button>
                </div>
            </div>

            <ScrollArea className="min-h-0 flex-1">
                <div className="space-y-1.5 p-2">
                    {alliances.map((alliance) => {
                        const stats = statsByAlliance[alliance.id]
                        const isHighlighted = highlightAllianceId === alliance.id
                        const disconnectedCount = stats?.disconnectedNodeIds.length ?? 0

                        return (
                            <button
                                key={alliance.id}
                                type="button"
                                onClick={() =>
                                    onToggleHighlight(isHighlighted ? null : alliance.id)
                                }
                                className={`w-full rounded-lg border p-2 text-left transition-colors ${
                                    isHighlighted
                                        ? 'border-primary bg-accent/80'
                                        : 'border-border/60 bg-background/40 hover:bg-accent/30'
                                }`}
                            >
                                <div className="flex items-center gap-2">
                                    <span className="text-muted-foreground w-4 text-right font-mono text-[11px]">
                                        {alliance.rank}
                                    </span>
                                    <span
                                        className="size-3.5 shrink-0 rounded-sm border border-white/30"
                                        style={{backgroundColor: alliance.color}}
                                    />
                                    <span className="min-w-0 flex-1 truncate text-xs font-semibold">
                                        [{alliance.tag}] {alliance.name}
                                    </span>
                                    <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                                        {stats?.totalNodes ?? 0}
                                    </Badge>
                                </div>

                                {(stats?.totalNodes ?? 0) > 0 && (
                                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-6 text-[10px]">
                                        <span
                                            title="Города / деревни (лимит 6, Королевский город не учитывается)"
                                            className={
                                                (stats?.citiesCount ?? 0) >
                                                ALLIANCE_TERRITORY_LIMITS.maxCities
                                                    ? 'font-semibold text-red-400'
                                                    : 'text-sky-300'
                                            }
                                        >
                                            Г:{stats?.citiesCount ?? 0}/
                                            {ALLIANCE_TERRITORY_LIMITS.maxCities}
                                        </span>
                                        <span
                                            title="Цитадели / раскопки (лимит 4, Королевский город не учитывается)"
                                            className={
                                                (stats?.strongholdsCount ?? 0) >
                                                ALLIANCE_TERRITORY_LIMITS.maxStrongholds
                                                    ? 'font-semibold text-red-400'
                                                    : 'text-orange-300'
                                            }
                                        >
                                            Ц:{stats?.strongholdsCount ?? 0}/
                                            {ALLIANCE_TERRITORY_LIMITS.maxStrongholds}
                                        </span>
                                        <span className="inline-flex items-center gap-0.5 text-amber-300">
                                            <Flame className="size-3" />
                                            {stats?.fireCrystalsPerHour ?? 0}/ч
                                        </span>
                                        {stats?.holdsRoyalCity && (
                                            <span
                                                title="Королевский город (+10% скорости похода, вне лимита 6/4)"
                                                className="inline-flex items-center gap-0.5 font-semibold text-yellow-300"
                                            >
                                                <Crown className="size-3" />
                                                RC
                                            </span>
                                        )}
                                        {disconnectedCount > 0 && (
                                            <span className="inline-flex items-center gap-0.5 text-red-400">
                                                <AlertTriangle className="size-3" />
                                                разрыв: {disconnectedCount}
                                            </span>
                                        )}
                                    </div>
                                )}
                            </button>
                        )
                    })}
                </div>
            </ScrollArea>
        </aside>
    )
}
