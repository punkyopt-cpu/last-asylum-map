import {useCallback, useRef, useState} from 'react'
import type {PointerEvent, WheelEvent} from 'react'

export interface MapViewport {
    zoom: number
    panX: number
    panY: number
}

const MIN_ZOOM = 0.65
const MAX_ZOOM = 4.5
const ZOOM_STEP = 1.25

/**
 * Управляет масштабированием (zoom) и перемещением (pan) области просмотра SVG-карты.
 */
export function useMapViewport() {
    const [viewport, setViewport] = useState<MapViewport>({zoom: 1, panX: 0, panY: 0})
    const dragRef = useRef<{
        active: boolean
        startX: number
        startY: number
        origPanX: number
        origPanY: number
        moved: boolean
    }>({
        active: false,
        startX: 0,
        startY: 0,
        origPanX: 0,
        origPanY: 0,
        moved: false,
    })

    const zoomIn = useCallback(() => {
        setViewport((prev) => ({
            ...prev,
            zoom: Math.min(MAX_ZOOM, Number((prev.zoom * ZOOM_STEP).toFixed(2))),
        }))
    }, [])

    const zoomOut = useCallback(() => {
        setViewport((prev) => ({
            ...prev,
            zoom: Math.max(MIN_ZOOM, Number((prev.zoom / ZOOM_STEP).toFixed(2))),
        }))
    }, [])

    const resetViewport = useCallback(() => {
        setViewport({zoom: 1, panX: 0, panY: 0})
    }, [])

    const handleWheel = useCallback((event: WheelEvent<SVGSVGElement>) => {
        event.preventDefault()
        const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12
        setViewport((prev) => ({
            ...prev,
            zoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number((prev.zoom * factor).toFixed(3)))),
        }))
    }, [])

    const handlePointerDown = useCallback(
        (event: PointerEvent<SVGSVGElement>) => {
            if (event.button !== 0 && event.button !== 1) return
            const target = event.target as HTMLElement | SVGElement | null
            if (target?.closest('[data-map-node="true"]')) return

            dragRef.current = {
                active: true,
                startX: event.clientX,
                startY: event.clientY,
                origPanX: viewport.panX,
                origPanY: viewport.panY,
                moved: false,
            }
            event.currentTarget.setPointerCapture(event.pointerId)
        },
        [viewport.panX, viewport.panY],
    )

    const handlePointerMove = useCallback((event: PointerEvent<SVGSVGElement>) => {
        if (!dragRef.current.active) return
        const dx = event.clientX - dragRef.current.startX
        const dy = event.clientY - dragRef.current.startY
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
            dragRef.current.moved = true
        }
        setViewport((prev) => ({
            ...prev,
            panX: dragRef.current.origPanX + dx / prev.zoom,
            panY: dragRef.current.origPanY + dy / prev.zoom,
        }))
    }, [])

    const handlePointerUp = useCallback((event: PointerEvent<SVGSVGElement>) => {
        if (!dragRef.current.active) return
        dragRef.current.active = false
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId)
        }
    }, [])

    return {
        viewport,
        zoomIn,
        zoomOut,
        resetViewport,
        handleWheel,
        handlePointerDown,
        handlePointerMove,
        handlePointerUp,
    }
}
