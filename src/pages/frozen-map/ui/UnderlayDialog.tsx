import {ImagePlus, Trash2} from 'lucide-react'
import {type ChangeEvent, useRef} from 'react'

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
import {Slider} from '@/shared/ui/slider'

import type {MapUnderlayConfig} from '../model/types'

interface UnderlayDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    underlay: MapUnderlayConfig
    onUpdateUnderlay: (patch: Partial<MapUnderlayConfig>) => void
    onClearUnderlay: () => void
}

/**
 * Диалог загрузки и калибровки пользовательской подложки карты (скриншота из игры)
 * поверх координатной сетки Frozen Era.
 */
export function UnderlayDialog({
    open,
    onOpenChange,
    underlay,
    onUpdateUnderlay,
    onClearUnderlay,
}: UnderlayDialogProps) {
    const fileInputRef = useRef<HTMLInputElement | null>(null)

    const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0]
        if (!file) return
        const reader = new FileReader()
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                onUpdateUnderlay({imageDataUrl: reader.result})
            }
        }
        reader.readAsDataURL(file)
        event.target.value = ''
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Подложка карты из игры</DialogTitle>
                    <DialogDescription>
                        Загрузите скриншот карты Snow Realm (PNG/JPG/WebP) и откалибруйте его под
                        сетку узлов 1..999.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleFileChange}
                    />

                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            variant="secondary"
                            className="gap-2"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <ImagePlus className="size-4" />
                            {underlay.imageDataUrl ? 'Заменить скриншот' : 'Выбрать скриншот'}
                        </Button>

                        {underlay.imageDataUrl && (
                            <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                className="gap-1.5"
                                onClick={onClearUnderlay}
                            >
                                <Trash2 className="size-3.5" />
                                Убрать
                            </Button>
                        )}
                    </div>

                    <div className="space-y-3">
                        <div className="space-y-1.5">
                            <div className="flex justify-between text-xs">
                                <Label>Прозрачность</Label>
                                <span className="text-muted-foreground">
                                    {Math.round(underlay.opacity * 100)}%
                                </span>
                            </div>
                            <Slider
                                value={[underlay.opacity]}
                                min={0.1}
                                max={1}
                                step={0.05}
                                onValueChange={([value]) => onUpdateUnderlay({opacity: value})}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex justify-between text-xs">
                                <Label>Масштаб подложки</Label>
                                <span className="text-muted-foreground">
                                    {Math.round(underlay.scale * 100)}%
                                </span>
                            </div>
                            <Slider
                                value={[underlay.scale]}
                                min={0.6}
                                max={1.6}
                                step={0.02}
                                onValueChange={([value]) => onUpdateUnderlay({scale: value})}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <div className="flex justify-between text-xs">
                                    <Label>Смещение X</Label>
                                    <span className="text-muted-foreground">
                                        {underlay.offsetX}px
                                    </span>
                                </div>
                                <Slider
                                    value={[underlay.offsetX]}
                                    min={-200}
                                    max={200}
                                    step={5}
                                    onValueChange={([value]) => onUpdateUnderlay({offsetX: value})}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <div className="flex justify-between text-xs">
                                    <Label>Смещение Y</Label>
                                    <span className="text-muted-foreground">
                                        {underlay.offsetY}px
                                    </span>
                                </div>
                                <Slider
                                    value={[underlay.offsetY]}
                                    min={-200}
                                    max={200}
                                    step={5}
                                    onValueChange={([value]) => onUpdateUnderlay({offsetY: value})}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <DialogFooter>
                    <Button type="button" onClick={() => onOpenChange(false)}>
                        Готово
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
