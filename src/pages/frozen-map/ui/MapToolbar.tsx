import {
    CloudUpload,
    Download,
    Eye,
    FileJson,
    Image as ImageIcon,
    RotateCcw,
    Search,
    ZoomIn,
    ZoomOut,
} from 'lucide-react'

import {Button} from '@/shared/ui/button'
import {Input} from '@/shared/ui/input'
import {Label} from '@/shared/ui/label'
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/shared/ui/select'
import {Switch} from '@/shared/ui/switch'

import type {MapNodeKind, MapNodeLevel} from '../model/types'
import type {MapFilters, MapLayers} from '../model/useMapStore'

interface MapToolbarProps {
    readOnly: boolean
    lockedReadOnly: boolean
    zoom: number
    filters: MapFilters
    layers: MapLayers
    isExporting: boolean
    hasUnderlay: boolean
    onReadOnlyChange: (readOnly: boolean) => void
    onZoomIn: () => void
    onZoomOut: () => void
    onResetViewport: () => void
    onFilterChange: <K extends keyof MapFilters>(key: K, value: MapFilters[K]) => void
    onToggleLayer: (key: keyof MapLayers) => void
    onOpenUnderlay: () => void
    onOpenPublish: () => void
    onExportPng: () => void
    onExportJson: () => void
    onClearAssignments: () => void
}

const VALID_LEVELS = new Set<number>([1, 2, 3, 4, 5, 6, 7])
const VALID_KINDS = new Set<string>(['royal_city', 'city', 'stronghold'])

function parseLevelFilter(value: string): MapNodeLevel | 'all' {
    if (value === 'all') return 'all'
    const num = Number(value)
    if (VALID_LEVELS.has(num)) {
        return num as MapNodeLevel
    }
    return 'all'
}

function parseKindFilter(value: string): MapNodeKind | 'all' {
    if (value === 'all') return 'all'
    if (VALID_KINDS.has(value)) {
        return value as MapNodeKind
    }
    return 'all'
}

/**
 * Верхняя панель инструментов планировщика: зум, поиск и фильтры городов,
 * управление слоями, подложка из игры и экспорт PNG / JSON.
 */
export function MapToolbar({
    readOnly,
    lockedReadOnly,
    zoom,
    filters,
    layers,
    isExporting,
    hasUnderlay,
    onReadOnlyChange,
    onZoomIn,
    onZoomOut,
    onResetViewport,
    onFilterChange,
    onToggleLayer,
    onOpenUnderlay,
    onOpenPublish,
    onExportPng,
    onExportJson,
    onClearAssignments,
}: MapToolbarProps) {
    return (
        <div className="border-border/80 bg-card/85 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-48">
                    <Search className="text-muted-foreground pointer-events-none absolute top-2 left-2.5 size-3.5" />
                    <Input
                        value={filters.search}
                        onChange={(e) => onFilterChange('search', e.target.value)}
                        placeholder="Город, баф, 500:500..."
                        className="h-8 pl-8 text-xs"
                    />
                </div>

                <Select
                    value={String(filters.level)}
                    onValueChange={(value) => onFilterChange('level', parseLevelFilter(value))}
                >
                    <SelectTrigger className="h-8 w-28 text-xs">
                        <SelectValue placeholder="Уровень" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Все уровни</SelectItem>
                        <SelectItem value="7">Королевский</SelectItem>
                        <SelectItem value="6">Lv.6 (8)</SelectItem>
                        <SelectItem value="5">Lv.5 (16)</SelectItem>
                        <SelectItem value="4">Lv.4 (24)</SelectItem>
                        <SelectItem value="3">Lv.3 (32)</SelectItem>
                        <SelectItem value="2">Lv.2 (40)</SelectItem>
                        <SelectItem value="1">Lv.1 (48)</SelectItem>
                    </SelectContent>
                </Select>

                <Select
                    value={filters.kind}
                    onValueChange={(value) => onFilterChange('kind', parseKindFilter(value))}
                >
                    <SelectTrigger className="h-8 w-32 text-xs">
                        <SelectValue placeholder="Тип узла" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Все типы</SelectItem>
                        <SelectItem value="city">Города</SelectItem>
                        <SelectItem value="stronghold">Укрепления</SelectItem>
                        <SelectItem value="royal_city">Королевский</SelectItem>
                    </SelectContent>
                </Select>

                <div className="flex items-center gap-1.5 text-xs">
                    <Switch
                        id="unassigned-only"
                        checked={filters.onlyUnassigned}
                        onCheckedChange={(checked) => onFilterChange('onlyUnassigned', checked)}
                    />
                    <Label htmlFor="unassigned-only" className="cursor-pointer text-xs">
                        Свободные
                    </Label>
                </div>

                <div className="bg-border mx-1 h-5 w-px" />

                <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="size-8"
                    onClick={onZoomOut}
                    aria-label="Отдалить"
                >
                    <ZoomOut className="size-3.5" />
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-8 px-2 font-mono text-xs"
                    onClick={onResetViewport}
                >
                    {Math.round(zoom * 100)}%
                </Button>
                <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="size-8"
                    onClick={onZoomIn}
                    aria-label="Приблизить"
                >
                    <ZoomIn className="size-3.5" />
                </Button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
                {(
                    [
                        ['showChains', 'Цепочки'],
                        ['showLabels', 'Подписи'],
                        ['showLegend', 'Легенда'],
                    ] as const
                ).map(([key, label]) => (
                    <Button
                        key={key}
                        type="button"
                        size="sm"
                        variant={layers[key] ? 'secondary' : 'ghost'}
                        className="h-8 px-2 text-xs"
                        onClick={() => onToggleLayer(key)}
                    >
                        {label}
                    </Button>
                ))}

                <div className="bg-border mx-1 h-5 w-px" />

                {!lockedReadOnly && (
                    <div className="border-border/60 flex items-center gap-1.5 rounded-md border px-2 py-1">
                        <Eye className="text-muted-foreground size-3.5" />
                        <Label htmlFor="readonly-switch" className="cursor-pointer text-xs">
                            Просмотр
                        </Label>
                        <Switch
                            id="readonly-switch"
                            checked={readOnly}
                            onCheckedChange={onReadOnlyChange}
                        />
                    </div>
                )}

                {!readOnly && (
                    <Button
                        type="button"
                        size="sm"
                        variant={hasUnderlay ? 'secondary' : 'outline'}
                        className="h-8 gap-1.5"
                        onClick={onOpenUnderlay}
                    >
                        <ImageIcon className="size-3.5" />
                        {hasUnderlay ? 'Подложка' : 'Скриншот'}
                    </Button>
                )}

                {!lockedReadOnly && !readOnly && (
                    <Button
                        type="button"
                        size="sm"
                        variant="default"
                        className="h-8 gap-1.5 bg-emerald-600 text-white hover:bg-emerald-500"
                        onClick={onOpenPublish}
                    >
                        <CloudUpload className="size-3.5" />
                        Опубликовать
                    </Button>
                )}

                <Button
                    type="button"
                    size="sm"
                    variant={lockedReadOnly ? 'default' : 'secondary'}
                    disabled={isExporting}
                    className="h-8 gap-1.5"
                    onClick={onExportPng}
                >
                    <Download className="size-3.5" />
                    {isExporting ? 'Экспорт...' : 'PNG'}
                </Button>

                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 gap-1.5"
                    onClick={onExportJson}
                >
                    <FileJson className="size-3.5" />
                    JSON
                </Button>

                {!readOnly && (
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive h-8 gap-1 text-xs"
                        onClick={onClearAssignments}
                    >
                        <RotateCcw className="size-3.5" />
                        Сброс
                    </Button>
                )}
            </div>
        </div>
    )
}
