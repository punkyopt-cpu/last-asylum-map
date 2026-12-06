import {create} from 'zustand'

import {createDefaultPlanSnapshot} from './repository'
import type {
    MapDataStatus,
    MapNodeKind,
    MapNodeLevel,
    MapNodeOverride,
    MapPlanSnapshot,
    MapSector,
    MapUnderlayConfig,
} from './types'

export interface MapFilters {
    search: string
    level: MapNodeLevel | 'all'
    kind: MapNodeKind | 'all'
    sector: MapSector | 'all'
    onlyUnassigned: boolean
    highlightAllianceId: string | null
}

export interface MapLayers {
    showChains: boolean
    showLabels: boolean
    showUnderlay: boolean
    showLegend: boolean
}

interface FrozenMapState {
    status: MapDataStatus
    errorMessage: string | null
    plan: MapPlanSnapshot
    /** ID города, для которого показан тултип по клику */
    tooltipNodeId: string | null
    /** ID города, открытого в модалке выбора альянса */
    modalNodeId: string | null
    readOnly: boolean
    filters: MapFilters
    layers: MapLayers

    hydrate: (plan: MapPlanSnapshot) => void
    setStatus: (status: MapDataStatus, errorMessage?: string | null) => void
    setTitle: (title: string) => void
    setTooltipNodeId: (nodeId: string | null) => void
    setModalNodeId: (nodeId: string | null) => void
    setReadOnly: (readOnly: boolean) => void

    assignNode: (nodeId: string, allianceId: string | null) => void
    setNodeNote: (nodeId: string, note: string) => void
    updateNodeOverride: (nodeId: string, patch: MapNodeOverride) => void
    resetNodeOverride: (nodeId: string) => void
    clearAllAssignments: () => void

    setUnderlay: (patch: Partial<MapUnderlayConfig>) => void
    clearUnderlay: () => void

    setFilter: <K extends keyof MapFilters>(key: K, value: MapFilters[K]) => void
    resetFilters: () => void
    toggleLayer: (key: keyof MapLayers) => void
}

const DEFAULT_FILTERS: MapFilters = {
    search: '',
    level: 'all',
    kind: 'all',
    sector: 'all',
    onlyUnassigned: false,
    highlightAllianceId: null,
}

const DEFAULT_LAYERS: MapLayers = {
    showChains: false,
    showLabels: true,
    showUnderlay: true,
    showLegend: true,
}

/**
 * Zustand store планировщика карты Frozen Era (Сервер #43, фиксированный Топ-15).
 */
export const useMapStore = create<FrozenMapState>((set) => ({
    status: 'loading',
    errorMessage: null,
    plan: createDefaultPlanSnapshot(),
    tooltipNodeId: null,
    modalNodeId: null,
    readOnly: false,
    filters: DEFAULT_FILTERS,
    layers: DEFAULT_LAYERS,

    hydrate: (plan) =>
        set({
            status: 'ready',
            errorMessage: null,
            plan,
        }),

    setStatus: (status, errorMessage = null) => set({status, errorMessage}),

    setTitle: (title) =>
        set((state) => ({
            plan: {...state.plan, title, updatedAt: new Date().toISOString()},
        })),

    setTooltipNodeId: (tooltipNodeId) => set({tooltipNodeId}),

    setModalNodeId: (modalNodeId) => set({modalNodeId}),

    setReadOnly: (readOnly) => set({readOnly}),

    assignNode: (nodeId, allianceId) =>
        set((state) => {
            if (state.readOnly) return state
            const nextAssignments = {...state.plan.assignments}
            if (allianceId === null) {
                delete nextAssignments[nodeId]
            } else {
                nextAssignments[nodeId] = allianceId
            }
            return {
                plan: {
                    ...state.plan,
                    assignments: nextAssignments,
                    updatedAt: new Date().toISOString(),
                },
            }
        }),

    setNodeNote: (nodeId, note) =>
        set((state) => {
            if (state.readOnly) return state
            const nextNotes = {...state.plan.notes}
            const trimmed = note.trim()
            if (!trimmed) {
                delete nextNotes[nodeId]
            } else {
                nextNotes[nodeId] = trimmed
            }
            return {
                plan: {
                    ...state.plan,
                    notes: nextNotes,
                    updatedAt: new Date().toISOString(),
                },
            }
        }),

    updateNodeOverride: (nodeId, patch) =>
        set((state) => {
            if (state.readOnly) return state
            const prev = state.plan.nodeOverrides[nodeId] ?? {}
            const merged: MapNodeOverride = {...prev, ...patch}
            return {
                plan: {
                    ...state.plan,
                    nodeOverrides: {
                        ...state.plan.nodeOverrides,
                        [nodeId]: merged,
                    },
                    updatedAt: new Date().toISOString(),
                },
            }
        }),

    resetNodeOverride: (nodeId) =>
        set((state) => {
            if (state.readOnly) return state
            const nextOverrides = {...state.plan.nodeOverrides}
            delete nextOverrides[nodeId]
            return {
                plan: {
                    ...state.plan,
                    nodeOverrides: nextOverrides,
                    updatedAt: new Date().toISOString(),
                },
            }
        }),

    clearAllAssignments: () =>
        set((state) => {
            if (state.readOnly) return state
            return {
                plan: {
                    ...state.plan,
                    assignments: {},
                    updatedAt: new Date().toISOString(),
                },
            }
        }),

    setUnderlay: (patch) =>
        set((state) => ({
            plan: {
                ...state.plan,
                underlay: {...state.plan.underlay, ...patch},
                updatedAt: new Date().toISOString(),
            },
        })),

    clearUnderlay: () =>
        set((state) => ({
            plan: {
                ...state.plan,
                underlay: {
                    imageDataUrl: null,
                    opacity: 0.75,
                    scale: 1,
                    offsetX: 0,
                    offsetY: 0,
                },
                updatedAt: new Date().toISOString(),
            },
        })),

    setFilter: (key, value) =>
        set((state) => ({
            filters: {...state.filters, [key]: value},
        })),

    resetFilters: () => set({filters: DEFAULT_FILTERS}),

    toggleLayer: (key) =>
        set((state) => ({
            layers: {...state.layers, [key]: !state.layers[key]},
        })),
}))
