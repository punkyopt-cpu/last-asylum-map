import {APP_CONFIG} from '@/shared/config'

import type {MapNodeOverride, MapPlanSnapshot, MapUnderlayConfig} from './types'

/**
 * Интерфейс репозитория для чтения, локального черновика и публикации плана карты.
 */
export interface MapPlanRepository {
    load(preferRemote?: boolean): Promise<MapPlanSnapshot>
    checkRemoteUpdate(): Promise<MapPlanSnapshot | null>
    save(snapshot: MapPlanSnapshot): Promise<void>
    reset(): Promise<MapPlanSnapshot>
    publish(snapshot: MapPlanSnapshot, token: string): Promise<void>
}

/**
 * Создаёт дефолтный пустой план распределения для Frozen Era (Сервер #43).
 */
export function createDefaultPlanSnapshot(): MapPlanSnapshot {
    return {
        version: 2,
        title: 'Сервер #43 — Распределение городов (Frozen Era)',
        eraName: 'Frozen Era (Snow Realm)',
        updatedAt: new Date().toISOString(),
        assignments: {},
        notes: {},
        nodeOverrides: {},
        underlay: {
            imageDataUrl: null,
            opacity: 0.75,
            scale: 1,
            offsetX: 0,
            offsetY: 0,
        },
    }
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseUnderlay(raw: unknown): MapUnderlayConfig {
    const fallback = createDefaultPlanSnapshot().underlay
    if (!isRecord(raw)) return fallback
    return {
        imageDataUrl: typeof raw.imageDataUrl === 'string' ? raw.imageDataUrl : null,
        opacity:
            typeof raw.opacity === 'number'
                ? Math.max(0, Math.min(1, raw.opacity))
                : fallback.opacity,
        scale:
            typeof raw.scale === 'number' ? Math.max(0.5, Math.min(2, raw.scale)) : fallback.scale,
        offsetX: typeof raw.offsetX === 'number' ? raw.offsetX : fallback.offsetX,
        offsetY: typeof raw.offsetY === 'number' ? raw.offsetY : fallback.offsetY,
    }
}

/**
 * Валидирует и безопасно преобразует внешние данные (из GitHub API, localStorage или JSON)
 * в типизированный снимок плана карты.
 */
export function parsePlanSnapshot(raw: unknown): MapPlanSnapshot | null {
    if (!isRecord(raw) || (raw.version !== 1 && raw.version !== 2)) return null

    const assignments: Record<string, string> = {}
    if (isRecord(raw.assignments)) {
        for (const [key, value] of Object.entries(raw.assignments)) {
            if (typeof value === 'string') assignments[key] = value
        }
    }

    const notes: Record<string, string> = {}
    if (isRecord(raw.notes)) {
        for (const [key, value] of Object.entries(raw.notes)) {
            if (typeof value === 'string') notes[key] = value
        }
    }

    const nodeOverrides: Record<string, MapNodeOverride> = {}
    if (isRecord(raw.nodeOverrides)) {
        for (const [key, value] of Object.entries(raw.nodeOverrides)) {
            if (!isRecord(value)) continue
            const item: MapNodeOverride = {}
            if (typeof value.name === 'string') item.name = value.name
            if (typeof value.production === 'string') item.production = value.production
            if (typeof value.requiredResistance === 'string') {
                item.requiredResistance = value.requiredResistance
            }
            if (Object.keys(item).length > 0) {
                nodeOverrides[key] = item
            }
        }
    }

    return {
        version: 2,
        title:
            typeof raw.title === 'string'
                ? raw.title
                : 'Сервер #43 — Распределение городов (Frozen Era)',
        eraName: typeof raw.eraName === 'string' ? raw.eraName : 'Frozen Era (Snow Realm)',
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
        assignments,
        notes,
        nodeOverrides,
        underlay: parseUnderlay(raw.underlay),
    }
}

function encodeUtf8Base64(text: string): string {
    const bytes = new TextEncoder().encode(text)
    let binary = ''
    for (const byte of bytes) {
        binary += String.fromCharCode(byte)
    }
    return btoa(binary)
}

function decodeUtf8Base64(base64: string): string {
    const cleaned = base64.replace(/\s+/g, '')
    const binary = atob(cleaned)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i)
    }
    return new TextDecoder().decode(bytes)
}

function getGitHubContentsUrl(): string {
    const {owner, repo, planFilePath} = APP_CONFIG.github
    return `https://api.github.com/repos/${owner}/${repo}/contents/${planFilePath}`
}

/**
 * Репозиторий поверх GitHub Contents API + локальный черновик в localStorage.
 * Публичная страница `/` читает актуальный `data/plan.json` из репозитория,
 * а редактор `/#/change` публикует обновления коммитом через Personal Access Token.
 */
export class GitHubMapPlanRepository implements MapPlanRepository {
    private readonly storageKey: string
    private lastSha: string | null = null
    private lastEtag: string | null = null

    constructor(storageKey: string = APP_CONFIG.storageKey) {
        this.storageKey = storageKey
    }

    private loadLocal(): MapPlanSnapshot | null {
        try {
            const raw = window.localStorage.getItem(this.storageKey)
            if (!raw) return null
            return parsePlanSnapshot(JSON.parse(raw))
        } catch {
            return null
        }
    }

    private async fetchRemote(useConditionalEtag: boolean): Promise<{
        changed: boolean
        snapshot: MapPlanSnapshot | null
    }> {
        try {
            const url = `${getGitHubContentsUrl()}?ref=${APP_CONFIG.github.branch}`
            const headers: Record<string, string> = {
                Accept: 'application/vnd.github+json',
            }
            if (useConditionalEtag && this.lastEtag) {
                headers['If-None-Match'] = this.lastEtag
            }

            const response = await fetch(url, {
                cache: 'no-store',
                headers,
            })

            if (response.status === 304) {
                return {changed: false, snapshot: null}
            }
            if (!response.ok) {
                return {changed: false, snapshot: null}
            }

            const etag = response.headers.get('etag')
            if (etag) {
                this.lastEtag = etag
            }

            const data: unknown = await response.json()
            if (!isRecord(data) || typeof data.content !== 'string') {
                return {changed: false, snapshot: null}
            }

            const remoteSha = typeof data.sha === 'string' ? data.sha : null
            if (useConditionalEtag && remoteSha && remoteSha === this.lastSha) {
                return {changed: false, snapshot: null}
            }
            if (remoteSha) {
                this.lastSha = remoteSha
            }

            const jsonText = decodeUtf8Base64(data.content)
            const snapshot = parsePlanSnapshot(JSON.parse(jsonText))
            return {changed: Boolean(snapshot), snapshot}
        } catch {
            return {changed: false, snapshot: null}
        }
    }

    async load(preferRemote = true): Promise<MapPlanSnapshot> {
        const {snapshot: remote} = await this.fetchRemote(false)
        const local = this.loadLocal()

        if (preferRemote && remote) {
            return remote
        }
        if (local && remote) {
            return local.updatedAt >= remote.updatedAt ? local : remote
        }
        return local ?? remote ?? createDefaultPlanSnapshot()
    }

    async checkRemoteUpdate(): Promise<MapPlanSnapshot | null> {
        const {changed, snapshot} = await this.fetchRemote(true)
        return changed ? snapshot : null
    }

    async save(snapshot: MapPlanSnapshot): Promise<void> {
        const next: MapPlanSnapshot = {
            ...snapshot,
            updatedAt: new Date().toISOString(),
        }
        window.localStorage.setItem(this.storageKey, JSON.stringify(next))
    }

    async reset(): Promise<MapPlanSnapshot> {
        const fresh = createDefaultPlanSnapshot()
        window.localStorage.setItem(this.storageKey, JSON.stringify(fresh))
        return fresh
    }

    async publish(snapshot: MapPlanSnapshot, token: string): Promise<void> {
        const cleanToken = token.trim()
        if (!cleanToken) {
            throw new Error('Укажите GitHub Personal Access Token.')
        }

        const contentsUrl = getGitHubContentsUrl()
        let existingSha: string | undefined

        const getRes = await fetch(`${contentsUrl}?ref=${APP_CONFIG.github.branch}`, {
            cache: 'no-store',
            headers: {
                Accept: 'application/vnd.github+json',
                Authorization: `Bearer ${cleanToken}`,
            },
        })

        if (getRes.ok) {
            const data: unknown = await getRes.json()
            if (isRecord(data) && typeof data.sha === 'string') {
                existingSha = data.sha
            }
        } else if (getRes.status === 401 || getRes.status === 403) {
            throw new Error('Неверный токен или не хватает прав Contents (Read and write).')
        }

        const payloadSnapshot: MapPlanSnapshot = {
            ...snapshot,
            updatedAt: new Date().toISOString(),
        }

        const body: Record<string, unknown> = {
            message: 'chore(карта): обновить распределение городов',
            content: encodeUtf8Base64(`${JSON.stringify(payloadSnapshot, null, 2)}\n`),
            branch: APP_CONFIG.github.branch,
        }
        if (existingSha) {
            body.sha = existingSha
        }

        const putRes = await fetch(contentsUrl, {
            method: 'PUT',
            headers: {
                Accept: 'application/vnd.github+json',
                Authorization: `Bearer ${cleanToken}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
        })

        if (!putRes.ok) {
            if (putRes.status === 401 || putRes.status === 403) {
                throw new Error(
                    'Отказано в доступе: проверьте права токена (Contents: Read & Write).',
                )
            }
            if (putRes.status === 409) {
                throw new Error('Конфликт версий файла — нажмите «Опубликовать» ещё раз.')
            }
            throw new Error(`Ошибка GitHub API (${putRes.status}).`)
        }

        await this.save(payloadSnapshot)
    }
}

/**
 * Экземпляр репозитория по умолчанию для страницы карты.
 */
export const mapPlanRepository: MapPlanRepository = new GitHubMapPlanRepository()
