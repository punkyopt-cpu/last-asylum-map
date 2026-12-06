import {useCallback, useEffect, useRef, useState} from 'react'

import {type MapPlanRepository, mapPlanRepository} from '../model/repository'
import {useMapStore} from '../model/useMapStore'

const POLL_INTERVAL_MS = 30_000

/**
 * Синхронизирует состояние планировщика с репозиторием:
 * загрузка с GitHub/localStorage, автообновление по хешу (SHA/ETag) в режиме просмотра,
 * автосохранение черновика, публикация на GitHub и экспорт JSON.
 */
export function useMapPersistence(
    preferRemote = true,
    repository: MapPlanRepository = mapPlanRepository,
) {
    const hydrate = useMapStore((s) => s.hydrate)
    const setStatus = useMapStore((s) => s.setStatus)
    const status = useMapStore((s) => s.status)
    const plan = useMapStore((s) => s.plan)
    const readOnly = useMapStore((s) => s.readOnly)
    const hydratedRef = useRef(false)
    const [isPublishing, setIsPublishing] = useState(false)

    useEffect(() => {
        let cancelled = false
        setStatus('loading')
        repository
            .load(preferRemote)
            .then((loaded) => {
                if (cancelled) return
                hydratedRef.current = true
                hydrate(loaded)
            })
            .catch(() => {
                if (cancelled) return
                setStatus('error', 'Не удалось загрузить план карты.')
            })

        return () => {
            cancelled = true
        }
    }, [hydrate, preferRemote, repository, setStatus])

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
        link.download = `last-asylum-frozen-era-${new Date().toISOString().slice(0, 10)}.json`
        link.click()
        URL.revokeObjectURL(url)
    }, [])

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
        publishPlan,
        resetPlan,
    }
}
