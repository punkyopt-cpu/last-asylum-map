import {AlertCircle, Snowflake} from 'lucide-react'
import {useCallback, useEffect, useMemo, useRef, useState} from 'react'

import {Badge} from '@/shared/ui/badge'
import {Button} from '@/shared/ui/button'
import {Input} from '@/shared/ui/input'

import {useMapExport} from '../hooks/useMapExport'
import {useMapPersistence} from '../hooks/useMapPersistence'
import {useMapViewport} from '../hooks/useMapViewport'
import {FROZEN_ERA_NODES, TOP_15_ALLIANCES} from '../model/frozenEraSeed'
import {useMapStore} from '../model/useMapStore'
import {applyNodeOverrides, computeAllianceStats, matchesNodeFilters} from '../utils/utils'
import {AllianceSidebar} from './AllianceSidebar'
import {CitiesSidebar} from './CitiesSidebar'
import {CityModal} from './CityModal'
import {CityTooltipCard} from './CityTooltipCard'
import {MapCanvas} from './MapCanvas'
import {MapToolbar} from './MapToolbar'
import {PublishDialog} from './PublishDialog'
import {UnderlayDialog} from './UnderlayDialog'

interface FrozenMapPageProps {
    initialReadOnly?: boolean
    lockedReadOnly?: boolean
}

/**
 * Главная страница планировщика распределения городов для Frozen Era (Сервер #43).
 * На `/` работает в режиме просмотра из GitHub `data/plan.json`, на `/#/change` — редактор с публикацией.
 */
export function FrozenMapPage({
    initialReadOnly = false,
    lockedReadOnly = false,
}: FrozenMapPageProps) {
    const svgRef = useRef<SVGSVGElement | null>(null)
    const [underlayOpen, setUnderlayOpen] = useState(false)
    const [publishOpen, setPublishOpen] = useState(false)

    const status = useMapStore((s) => s.status)
    const errorMessage = useMapStore((s) => s.errorMessage)
    const plan = useMapStore((s) => s.plan)
    const tooltipNodeId = useMapStore((s) => s.tooltipNodeId)
    const modalNodeId = useMapStore((s) => s.modalNodeId)
    const readOnly = useMapStore((s) => s.readOnly)
    const filters = useMapStore((s) => s.filters)
    const layers = useMapStore((s) => s.layers)

    const setTitle = useMapStore((s) => s.setTitle)
    const setTooltipNodeId = useMapStore((s) => s.setTooltipNodeId)
    const setModalNodeId = useMapStore((s) => s.setModalNodeId)
    const setReadOnly = useMapStore((s) => s.setReadOnly)
    const assignNode = useMapStore((s) => s.assignNode)
    const setNodeNote = useMapStore((s) => s.setNodeNote)
    const updateNodeOverride = useMapStore((s) => s.updateNodeOverride)
    const resetNodeOverride = useMapStore((s) => s.resetNodeOverride)
    const clearAllAssignments = useMapStore((s) => s.clearAllAssignments)
    const setUnderlay = useMapStore((s) => s.setUnderlay)
    const clearUnderlay = useMapStore((s) => s.clearUnderlay)
    const setFilter = useMapStore((s) => s.setFilter)
    const toggleLayer = useMapStore((s) => s.toggleLayer)

    useEffect(() => {
        setReadOnly(initialReadOnly)
    }, [initialReadOnly, setReadOnly])

    const {isPublishing, exportJson, publishPlan, resetPlan} = useMapPersistence(lockedReadOnly)
    const {
        viewport,
        zoomIn,
        zoomOut,
        resetViewport,
        handleWheel,
        handlePointerDown,
        handlePointerMove,
        handlePointerUp,
    } = useMapViewport()
    const {isExporting, exportError, exportPng} = useMapExport(svgRef)

    const effectiveNodes = useMemo(
        () => applyNodeOverrides(FROZEN_ERA_NODES, plan.nodeOverrides),
        [plan.nodeOverrides],
    )

    const statsByAlliance = useMemo(
        () => computeAllianceStats(TOP_15_ALLIANCES, effectiveNodes, plan.assignments),
        [effectiveNodes, plan.assignments],
    )

    const disconnectedNodeIds = useMemo(() => {
        const set = new Set<string>()
        for (const stats of Object.values(statsByAlliance)) {
            for (const id of stats.disconnectedNodeIds) {
                set.add(id)
            }
        }
        return set
    }, [statsByAlliance])

    const visibleNodeIds = useMemo(() => {
        const set = new Set<string>()
        for (const node of effectiveNodes) {
            if (matchesNodeFilters(node, filters, plan.assignments)) {
                set.add(node.id)
            }
        }
        return set
    }, [effectiveNodes, filters, plan.assignments])

    const tooltipNode = useMemo(
        () => effectiveNodes.find((node) => node.id === tooltipNodeId) ?? null,
        [effectiveNodes, tooltipNodeId],
    )

    const tooltipAlliance = useMemo(() => {
        if (!tooltipNode) return null
        const allianceId = plan.assignments[tooltipNode.id]
        if (!allianceId) return null
        return TOP_15_ALLIANCES.find((a) => a.id === allianceId) ?? null
    }, [plan.assignments, tooltipNode])

    const modalNode = useMemo(
        () => effectiveNodes.find((node) => node.id === modalNodeId) ?? null,
        [effectiveNodes, modalNodeId],
    )

    const assignedCount = Object.keys(plan.assignments).length

    const handleSaveCity = useCallback(
        (nodeId: string, allianceId: string | null, note: string) => {
            assignNode(nodeId, allianceId)
            setNodeNote(nodeId, note)
        },
        [assignNode, setNodeNote],
    )

    if (status === 'loading') {
        return (
            <div className="bg-background text-muted-foreground flex h-screen items-center justify-center text-sm">
                Загрузка карты Frozen Era...
            </div>
        )
    }

    if (status === 'error') {
        return (
            <div className="bg-background flex h-screen flex-col items-center justify-center gap-3 p-6 text-center">
                <AlertCircle className="text-destructive size-8" />
                <p className="text-foreground text-sm">
                    {errorMessage ?? 'Ошибка загрузки плана.'}
                </p>
                <Button onClick={() => void resetPlan()}>Сбросить и создать новый план</Button>
            </div>
        )
    }

    return (
        <div className="bg-background flex h-screen flex-col gap-2.5 overflow-hidden p-3">
            <header className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2.5">
                    <div className="bg-primary/15 text-primary flex size-8 items-center justify-center rounded-lg">
                        <Snowflake className="size-5" />
                    </div>
                    <div className="flex items-center gap-2">
                        <Input
                            value={plan.title}
                            disabled={readOnly}
                            onChange={(e) => setTitle(e.target.value)}
                            aria-label="Название плана карты"
                            className="hover:border-border focus-visible:border-ring h-8 w-80 border-transparent bg-transparent px-1.5 text-sm font-semibold"
                        />
                        <Badge variant="outline" className="text-xs">
                            Квадратная карта · 169 территорий
                        </Badge>
                    </div>
                </div>

                <div className="text-muted-foreground flex items-center gap-2 text-xs">
                    <span>
                        Назначено: <strong className="text-foreground">{assignedCount}</strong> /{' '}
                        {FROZEN_ERA_NODES.length}
                    </span>
                    <span className="hidden sm:inline">
                        · Кликните по городу для выбора альянса
                    </span>
                    {exportError && (
                        <Badge variant="secondary" className="text-xs">
                            {exportError}
                        </Badge>
                    )}
                </div>
            </header>

            <MapToolbar
                readOnly={readOnly}
                lockedReadOnly={lockedReadOnly}
                zoom={viewport.zoom}
                filters={filters}
                layers={layers}
                isExporting={isExporting}
                hasUnderlay={Boolean(plan.underlay.imageDataUrl)}
                onReadOnlyChange={setReadOnly}
                onZoomIn={zoomIn}
                onZoomOut={zoomOut}
                onResetViewport={resetViewport}
                onFilterChange={setFilter}
                onToggleLayer={toggleLayer}
                onOpenUnderlay={() => setUnderlayOpen(true)}
                onOpenPublish={() => setPublishOpen(true)}
                onExportPng={() => void exportPng()}
                onExportJson={exportJson}
                onClearAssignments={clearAllAssignments}
            />

            <main className="flex min-h-0 flex-1 gap-2.5">
                <AllianceSidebar
                    alliances={TOP_15_ALLIANCES}
                    statsByAlliance={statsByAlliance}
                    highlightAllianceId={filters.highlightAllianceId}
                    onToggleHighlight={(id) => setFilter('highlightAllianceId', id)}
                />

                <div className="relative min-w-0 flex-1">
                    <MapCanvas
                        svgRef={svgRef}
                        title={plan.title}
                        nodes={effectiveNodes}
                        visibleNodeIds={visibleNodeIds}
                        alliances={TOP_15_ALLIANCES}
                        assignments={plan.assignments}
                        disconnectedNodeIds={disconnectedNodeIds}
                        selectedNodeId={tooltipNodeId ?? modalNodeId}
                        layers={layers}
                        underlay={plan.underlay}
                        viewport={viewport}
                        onNodeClick={setTooltipNodeId}
                        onWheel={handleWheel}
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                    />
                    {tooltipNode && (
                        <CityTooltipCard
                            node={tooltipNode}
                            alliance={tooltipAlliance}
                            note={plan.notes[tooltipNode.id] ?? ''}
                            readOnly={readOnly}
                            onEdit={() => setModalNodeId(tooltipNode.id)}
                            onClose={() => setTooltipNodeId(null)}
                        />
                    )}
                </div>

                <CitiesSidebar
                    nodes={effectiveNodes}
                    alliances={TOP_15_ALLIANCES}
                    assignments={plan.assignments}
                    overrides={plan.nodeOverrides}
                    selectedNodeId={tooltipNodeId ?? modalNodeId}
                    readOnly={readOnly}
                    onSelectNode={setTooltipNodeId}
                    onUpdateOverride={updateNodeOverride}
                    onResetOverride={resetNodeOverride}
                />
            </main>

            <footer className="text-muted-foreground flex items-center justify-between px-1 text-[11px]">
                <span>Last Asylum: Plague · Сервер #43 · Топ-15 альянсов · Frozen Era</span>
                <span className="text-foreground/80 font-medium">© by Yopta</span>
            </footer>

            <CityModal
                key={modalNode?.id ?? 'closed'}
                node={modalNode}
                alliances={TOP_15_ALLIANCES}
                assignedAllianceId={modalNode ? (plan.assignments[modalNode.id] ?? null) : null}
                note={modalNode ? (plan.notes[modalNode.id] ?? '') : ''}
                readOnly={readOnly}
                onClose={() => setModalNodeId(null)}
                onSave={handleSaveCity}
            />

            <PublishDialog
                open={publishOpen}
                onOpenChange={setPublishOpen}
                isPublishing={isPublishing}
                onPublish={publishPlan}
            />

            <UnderlayDialog
                open={underlayOpen}
                onOpenChange={setUnderlayOpen}
                underlay={plan.underlay}
                onUpdateUnderlay={setUnderlay}
                onClearUnderlay={clearUnderlay}
            />
        </div>
    )
}
