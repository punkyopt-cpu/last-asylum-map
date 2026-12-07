import {useCallback, useEffect, useRef, useState} from 'react'

import {type MapPlanRepository, mapPlanRepository} from '../model/repository'
import {useMapStore} from '../model/useMapStore'
import {validatePlanSnapshot} from '../model/validation'

const POLL_INTERVAL_MS = 30_000

/**
 * Синхронизирует состояние планировщика с репозиторием:
 * загрузка с GitHub/localStorage, автообновление по хешу (SHA/ETag) в режиме просмотра,
 * автосохранение черновика, публикация на GitHub, экспорт и верифицированный импорт JSON.
 */
export function useMapPersistence(
    preferRemote = true,
    repository: MapPlanRepository = mapPlanRepository,
) {
    const hydrate = useMapStore((s) => s.hydrate)
    const setCitiesSpec = useMapStore((s) => s.setCitiesSpec)
    const setStatus = useMapStore((s) => s.setStatus)
    const status = useMapStore((s) => s.status)
    const plan = useMapStore((s) => s.plan)
    const readOnly = useMapStore((s) => s.readOnly)
    const hydratedRef = useRef(false)
    const [isPublishing, setIsPublishing] = useState(false)

    useEffect(() => {
        let cancelled = false
        setStatus('loading')
        Promise.all([repository.load(preferRemote), repository.loadCitiesSpec()])
            .then(([loadedPlan, loadedCities]) => {
                if (cancelled) return
                hydratedRef.current = true
                setCitiesSpec(loadedCities)
                hydrate(loadedPlan)
            })
            .catch(() => {
                if (cancelled) return
                setStatus('error', 'Не удалось загрузить план карты.')
            })

        return () => {
            cancelled = true
        }
    }, [hydrate, preferRemote, repository, setCitiesSpec, setStatus])

    useEffect(() => {
        if (!preferRemote || status !== 'ready') return
        const intervalId = window.setInterval(() => {
            if (document.hidden) return
            void repository.checkRemoteUpdate().then((updated) => {
                if (updated) {
                    hydrate(updated)
                }
            })
        }, POLL_INTERVAL_MS)
        return () => window.clearInterval(intervalId)
    }, [hydrate, preferRemote, repository, status])

    useEffect(() => {
        if (!hydratedRef.current || status !== 'ready' || readOnly) return
        const timer = window.setTimeout(() => {
            void repository.save(plan)
        }, 250)
        return () => window.clearTimeout(timer)
    }, [plan, readOnly, repository, status])

    const exportJson = useCallback(() => {
        const currentPlan = useMapStore.getState().plan
        const blob = new Blob([JSON.stringify(currentPlan, null, 2)], {
            type: 'application/json;charset=utf-8',
        })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `plan-${currentPlan.activeDate}.json`
        link.click()
        URL.revokeObjectURL(url)
    }, [])

    const importJsonFile = useCallback(
        async (file: File): Promise<{ok: boolean; errors: string[]}> => {
            try {
                const text = await file.text()
                const parsed: unknown = JSON.parse(text)
                const validation = validatePlanSnapshot(parsed, true)
                if (!validation.ok || !validation.snapshot) {
                    return {ok: false, errors: validation.errors}
                }
                hydrate(validation.snapshot)
                await repository.save(validation.snapshot)
                return {ok: true, errors: []}
            } catch {
                return {ok: false, errors: ['Некорректный синтаксис JSON-файла.']}
            }
        },
        [hydrate, repository],
    )

    const publishPlan = useCallback(
        async (token: string): Promise<{ok: boolean; error?: string}> => {
            setIsPublishing(true)
            try {
                const currentPlan = useMapStore.getState().plan
                await repository.publish(currentPlan, token)
                return {ok: true}
            } catch (err) {
                return {
                    ok: false,
                    error: err instanceof Error ? err.message : 'Ошибка публикации на GitHub.',
                }
            } finally {
                setIsPublishing(false)
            }
        },
        [repository],
    )

    const resetPlan = useCallback(async () => {
        const fresh = await repository.reset()
        hydrate(fresh)
    }, [hydrate, repository])

    return {
        isPublishing,
        exportJson,
        importJsonFile,
        publishPlan,
        resetPlan,
    }
}
