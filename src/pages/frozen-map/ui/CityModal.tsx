import {Compass, Flame, Shield, ShieldAlert, Sparkles} from 'lucide-react'
import {useState} from 'react'

import {Badge} from '@/shared/ui/badge'
import {Button} from '@/shared/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/shared/ui/dialog'
import {Label} from '@/shared/ui/label'
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/shared/ui/select'
import {Textarea} from '@/shared/ui/textarea'

import {getSectorLabel} from '../model/frozenEraSeed'
import type {Alliance, MapNode} from '../model/types'
import {formatCoords, formatNodeLevel, getNodeKindLabel} from '../utils/utils'

interface CityModalProps {
    node: MapNode | null
    alliances: readonly Alliance[]
    assignedAllianceId: string | null
    note: string
    readOnly: boolean
    onClose: () => void
    onSave: (nodeId: string, allianceId: string | null, note: string) => void
}

const UNASSIGNED_VALUE = '__unassigned__'

/**
 * Модальное окно редактирования города: показывает название, уровень, производство/баф,
 * требуемое сопротивление и селектор выбора одного альянса из Топ-15 сервера #43.
 */
export function CityModal({
    node,
    alliances,
    assignedAllianceId,
    note,
    readOnly,
    onClose,
    onSave,
}: CityModalProps) {
    const [draftAllianceId, setDraftAllianceId] = useState<string | null>(assignedAllianceId)
    const [draftNote, setDraftNote] = useState(note)

    const handleConfirm = () => {
        if (!node) return
        onSave(node.id, draftAllianceId, draftNote)
        onClose()
    }

    return (
        <Dialog open={Boolean(node)} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-md">
                {node && (
                    <>
                        <DialogHeader>
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="secondary" className="text-xs font-bold">
                                    {formatNodeLevel(node.level)}
                                </Badge>
                                <Badge variant="outline" className="gap-1 text-xs">
                                    <Shield className="size-3" />
                                    {getNodeKindLabel(node.kind)}
                                </Badge>
                                <Badge variant="outline" className="gap-1 text-xs">
                                    <Compass className="size-3" />
                                    {getSectorLabel(node.sector)} · {formatCoords(node.x, node.y)}
                                </Badge>
                            </div>
                            <DialogTitle className="pt-1 text-lg">{node.name}</DialogTitle>
                            <DialogDescription className="sr-only">
                                Назначение альянса из Топ-15 сервера 43 для выбранного города
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-4">
                            <div className="border-border/80 bg-background/60 rounded-lg border p-3">
                                <div className="text-primary flex items-center gap-1.5 text-xs font-semibold">
                                    <Sparkles className="size-3.5" />
                                    Производство и баф города
                                </div>
                                <p className="text-foreground mt-1 text-sm font-medium">
                                    {node.bonusLabel}
                                </p>
                                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                                    <span className="inline-flex items-center gap-1 text-cyan-300">
                                        <ShieldAlert className="size-3.5" />
                                        Сопротивление: {node.requiredResistance}
                                    </span>
                                    {node.fireCrystalsPerHour > 0 && (
                                        <span className="inline-flex items-center gap-1 text-amber-300">
                                            <Flame className="size-3.5" />+
                                            {node.fireCrystalsPerHour} Fire Crystals / ч
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="city-alliance-select">
                                    Альянс (Топ-15 · Сервер #43)
                                </Label>
                                <Select
                                    disabled={readOnly}
                                    value={draftAllianceId ?? UNASSIGNED_VALUE}
                                    onValueChange={(value) =>
                                        setDraftAllianceId(
                                            value === UNASSIGNED_VALUE ? null : value,
                                        )
                                    }
                                >
                                    <SelectTrigger id="city-alliance-select" className="w-full">
                                        <SelectValue placeholder="Выберите альянс" />
                                    </SelectTrigger>
                                    <SelectContent position="popper" sideOffset={4}>
                                        <SelectItem value={UNASSIGNED_VALUE}>
                                            Свободен (нейтральный)
                                        </SelectItem>
                                        {alliances.map((alliance) => (
                                            <SelectItem key={alliance.id} value={alliance.id}>
                                                <span className="inline-flex items-center gap-2">
                                                    <span
                                                        className="inline-block size-2.5 shrink-0 rounded-xs border border-white/30"
                                                        style={{backgroundColor: alliance.color}}
                                                    />
                                                    <span>
                                                        {alliance.rank}. [{alliance.tag}]{' '}
                                                        {alliance.name}
                                                    </span>
                                                </span>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="city-modal-note">Заметка офицера</Label>
                                <Textarea
                                    id="city-modal-note"
                                    disabled={readOnly}
                                    rows={2}
                                    placeholder="Время захвата, приоритет, комментарий..."
                                    value={draftNote}
                                    onChange={(e) => setDraftNote(e.target.value)}
                                />
                            </div>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={onClose}>
                                Отмена
                            </Button>
                            {!readOnly && (
                                <Button type="button" onClick={handleConfirm}>
                                    Зафиксировать
                                </Button>
                            )}
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
    )
}
