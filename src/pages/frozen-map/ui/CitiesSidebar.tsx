import {
    Building2,
    ChevronDown,
    ChevronUp,
    PanelRightClose,
    PanelRightOpen,
    Pencil,
    RotateCcw,
    Search,
    ShieldAlert,
    Sparkles,
} from 'lucide-react'
import {useMemo, useState} from 'react'

import {Badge} from '@/shared/ui/badge'
import {Button} from '@/shared/ui/button'
import {Input} from '@/shared/ui/input'
import {Label} from '@/shared/ui/label'
import {ScrollArea} from '@/shared/ui/scroll-area'
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/shared/ui/select'
import {Textarea} from '@/shared/ui/textarea'

import type {Alliance, MapNode, MapNodeOverride} from '../model/types'
import {formatCoords, formatNodeLevel} from '../utils/utils'

interface CitiesSidebarProps {
    nodes: readonly MapNode[]
    alliances: readonly Alliance[]
    assignments: Record<string, string>
    overrides: Record<string, MapNodeOverride>
    selectedNodeId: string | null
    readOnly: boolean
    onSelectNode: (nodeId: string) => void
    onUpdateOverride: (nodeId: string, patch: MapNodeOverride) => void
    onResetOverride: (nodeId: string) => void
}

/**
 * Сворачиваемая правая панель со списком всех 169 городов/постов
 * и встроенным редактором названия, производства/бафа и отдельного блока «Сопротивление».
 */
export function CitiesSidebar({
    nodes,
    alliances,
    assignments,
    overrides,
    selectedNodeId,
    readOnly,
    onSelectNode,
    onUpdateOverride,
    onResetOverride,
}: CitiesSidebarProps) {
    const [collapsed, setCollapsed] = useState(
        () => typeof window !== 'undefined' && window.innerWidth < 1024,
    )
    const [search, setSearch] = useState('')
    const [levelFilter, setLevelFilter] = useState<string>('all')
    const [showOverrideEditor, setShowOverrideEditor] = useState(false)

    const allianceById = useMemo(() => {
        const map = new Map<string, Alliance>()
        for (const alliance of alliances) {
            map.set(alliance.id, alliance)
        }
        return map
    }, [alliances])

    const filteredNodes = useMemo(() => {
        const query = search.trim().toLowerCase()
        return [...nodes]
            .filter((node) => {
                if (levelFilter !== 'all' && String(node.level) !== levelFilter) return false
                if (!query) return true
                return (
                    node.name.toLowerCase().includes(query) ||
                    node.production.toLowerCase().includes(query) ||
                    node.requiredResistance.toLowerCase().includes(query) ||
                    formatCoords(node.x, node.y).includes(query)
                )
            })
            .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name, 'ru'))
    }, [levelFilter, nodes, search])

    const selectedNode = useMemo(
        () => nodes.find((node) => node.id === selectedNodeId) ?? null,
        [nodes, selectedNodeId],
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
                    aria-label="Развернуть список городов"
                    title="Развернуть список городов"
                >
                    <PanelRightOpen className="size-4" />
                </Button>
                <div className="text-muted-foreground mt-3 flex flex-col items-center gap-2">
                    <Building2 className="size-4" />
                    <span className="font-mono text-[10px] font-semibold">{nodes.length}</span>
                </div>
            </aside>
        )
    }

    const hasSelectedOverride = Boolean(selectedNode && overrides[selectedNode.id])

    return (
        <aside className="border-border/80 bg-card/80 flex h-full min-h-0 w-80 shrink-0 flex-col overflow-hidden rounded-xl border">
            <div className="border-border/70 flex items-center justify-between border-b px-3 py-2.5">
                <div className="min-w-0">
                    <h2 className="text-sm font-semibold">Города ({filteredNodes.length})</h2>
                    <p className="text-muted-foreground text-xs">Название, бафы и сопротивление</p>
                </div>
                <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-7"
                    onClick={() => setCollapsed(true)}
                    aria-label="Свернуть список городов"
                    title="Свернуть список городов"
                >
                    <PanelRightClose className="size-4" />
                </Button>
            </div>

            {!readOnly && selectedNode && (
                <div className="border-border/70 bg-background/40 border-b">
                    <button
                        type="button"
                        onClick={() => setShowOverrideEditor((prev) => !prev)}
                        className="hover:bg-accent/30 flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors"
                    >
                        <span className="text-muted-foreground inline-flex min-w-0 items-center gap-1.5 font-medium">
                            <Pencil className="size-3 shrink-0" />
                            <span className="truncate">
                                Править параметры: {formatNodeLevel(selectedNode.level)}
                            </span>
                        </span>
                        {showOverrideEditor ? (
                            <ChevronUp className="text-muted-foreground size-3.5 shrink-0" />
                        ) : (
                            <ChevronDown className="text-muted-foreground size-3.5 shrink-0" />
                        )}
                    </button>

                    {showOverrideEditor && (
                        <div className="space-y-2.5 px-3 pb-3">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                    <Badge variant="secondary" className="text-[11px] font-bold">
                                        {formatNodeLevel(selectedNode.level)}
                                    </Badge>
                                    <span className="text-muted-foreground font-mono text-[11px]">
                                        {formatCoords(selectedNode.x, selectedNode.y)}
                                    </span>
                                </div>
                                {hasSelectedOverride && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        className="text-muted-foreground hover:text-foreground h-6 gap-1 px-1.5 text-[11px]"
                                        onClick={() => onResetOverride(selectedNode.id)}
                                    >
                                        <RotateCcw className="size-3" />
                                        Сбросить
                                    </Button>
                                )}
                            </div>

                            <div className="space-y-1">
                                <Label htmlFor="city-cfg-name" className="text-[11px]">
                                    Название города
                                </Label>
                                <Input
                                    id="city-cfg-name"
                                    value={selectedNode.name}
                                    onChange={(e) =>
                                        onUpdateOverride(selectedNode.id, {name: e.target.value})
                                    }
                                    className="h-8 text-xs"
                                />
                            </div>

                            <div className="space-y-1">
                                <Label
                                    htmlFor="city-cfg-production"
                                    className="inline-flex items-center gap-1 text-[11px]"
                                >
                                    <Sparkles className="text-primary size-3" />
                                    Что даёт (производство / баф)
                                </Label>
                                <Textarea
                                    id="city-cfg-production"
                                    rows={2}
                                    value={selectedNode.production}
                                    onChange={(e) =>
                                        onUpdateOverride(selectedNode.id, {
                                            production: e.target.value,
                                        })
                                    }
                                    className="min-h-14 text-xs"
                                />
                            </div>

                            <div className="space-y-1 rounded-lg border border-cyan-500/30 bg-cyan-950/20 p-2">
                                <Label
                                    htmlFor="city-cfg-resistance"
                                    className="inline-flex items-center gap-1 text-[11px] text-cyan-300"
                                >
                                    <ShieldAlert className="size-3.5" />
                                    Сопротивление
                                </Label>
                                <Input
                                    id="city-cfg-resistance"
                                    value={selectedNode.requiredResistance}
                                    onChange={(e) =>
                                        onUpdateOverride(selectedNode.id, {
                                            requiredResistance: e.target.value,
                                        })
                                    }
                                    placeholder="например, 3 000 RES"
                                    className="bg-background/60 h-8 border-cyan-500/30 text-xs"
                                />
                            </div>
                        </div>
                    )}
                </div>
            )}

            <div className="border-border/60 flex items-center gap-1.5 border-b p-2">
                <div className="relative flex-1">
                    <Search className="text-muted-foreground pointer-events-none absolute top-2 left-2 size-3.5" />
                    <Input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Поиск города..."
                        className="h-7 pl-7 text-xs"
                    />
                </div>
                <Select value={levelFilter} onValueChange={setLevelFilter}>
                    <SelectTrigger className="h-7 w-24 text-xs">
                        <SelectValue placeholder="Ур." />
                    </SelectTrigger>
                    <SelectContent position="popper" sideOffset={4}>
                        <SelectItem value="all">Все</SelectItem>
                        <SelectItem value="7">RC</SelectItem>
                        <SelectItem value="6">Lv.6</SelectItem>
                        <SelectItem value="5">Lv.5</SelectItem>
                        <SelectItem value="4">Lv.4</SelectItem>
                        <SelectItem value="3">Lv.3</SelectItem>
                        <SelectItem value="2">Lv.2</SelectItem>
                        <SelectItem value="1">Lv.1</SelectItem>
                    </SelectContent>
                </Select>
            </div>

            <ScrollArea className="min-h-0 flex-1">
                <div className="space-y-1.5 p-2">
                    {filteredNodes.map((node) => {
                        const assignedId = assignments[node.id]
                        const alliance = assignedId ? allianceById.get(assignedId) : null
                        const isSelected = selectedNodeId === node.id

                        return (
                            <button
                                key={node.id}
                                type="button"
                                onClick={() => onSelectNode(node.id)}
                                className={`w-full rounded-lg border p-2 text-left transition-colors ${
                                    isSelected
                                        ? 'border-primary bg-accent/80'
                                        : 'border-border/60 bg-background/40 hover:bg-accent/30'
                                }`}
                            >
                                <div className="flex items-center justify-between gap-1.5">
                                    <div className="flex min-w-0 items-center gap-1.5">
                                        <Badge
                                            variant="secondary"
                                            className="px-1.5 py-0 text-[10px]"
                                        >
                                            {formatNodeLevel(node.level)}
                                        </Badge>
                                        <span className="truncate text-xs font-semibold">
                                            {node.name}
                                        </span>
                                    </div>
                                    {alliance && (
                                        <span
                                            className="inline-flex shrink-0 items-center gap-1 rounded px-1 py-0.5 text-[10px] font-semibold"
                                            style={{
                                                backgroundColor: `${alliance.color}26`,
                                                color: alliance.color,
                                            }}
                                        >
                                            [{alliance.tag}]
                                        </span>
                                    )}
                                </div>
                                <p className="text-muted-foreground mt-1 line-clamp-1 text-[11px]">
                                    {node.production}
                                </p>
                                <div className="mt-1 flex items-center justify-between text-[10px]">
                                    <span className="inline-flex items-center gap-1 text-cyan-300">
                                        <ShieldAlert className="size-3" />
                                        {node.requiredResistance}
                                    </span>
                                    <span className="text-muted-foreground font-mono">
                                        {formatCoords(node.x, node.y)}
                                    </span>
                                </div>
                            </button>
                        )
                    })}
                </div>
            </ScrollArea>
        </aside>
    )
}
