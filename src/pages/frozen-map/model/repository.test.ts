import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'

import {createDefaultPlanSnapshot, GitHubMapPlanRepository} from './repository'

function encodeBase64Utf8(text: string): string {
    const bytes = new TextEncoder().encode(text)
    let binary = ''
    for (const b of bytes) binary += String.fromCharCode(b)
    return btoa(binary)
}

function decodeBase64Utf8(base64: string): string {
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return new TextDecoder().decode(bytes)
}

describe('GitHubMapPlanRepository reverse publish & conflict protection', () => {
    const originalFetch = globalThis.fetch

    beforeEach(() => {
        window.localStorage.clear()
    })

    afterEach(() => {
        globalThis.fetch = originalFetch
        vi.restoreAllMocks()
    })

    it('публикует plan.json v3 через GET sha -> PUT UTF-8 Base64 и обновляет локальный sha', async () => {
        const plan = createDefaultPlanSnapshot()
        plan.days[0].assignments['royal-city'] = 'ally-1'

        const fetchMock = vi.fn<typeof fetch>()
        // 1) load() -> GET data/plan.json (sha-1)
        fetchMock.mockResolvedValueOnce(
            new Response(
                JSON.stringify({
                    sha: 'sha-1',
                    content: encodeBase64Utf8(JSON.stringify(plan)),
                }),
                {status: 200, headers: {etag: '"etag-1"'}},
            ),
        )
        // 2) publish() -> GET data/plan.json (sha-1, совпадает)
        fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({sha: 'sha-1'}), {status: 200}))
        // 3) publish() -> PUT data/plan.json -> sha-2
        fetchMock.mockResolvedValueOnce(
            new Response(JSON.stringify({content: {sha: 'sha-2'}}), {status: 200}),
        )

        globalThis.fetch = fetchMock
        const repo = new GitHubMapPlanRepository('test-storage-publish')
        const loaded = await repo.load(true)
        expect(loaded.days[0].assignments['royal-city']).toBe('ally-1')

        loaded.days[0].assignments['lv6-c7-r6'] = 'ally-2'
        await repo.publish(loaded, 'ghp_test_token')

        expect(fetchMock).toHaveBeenCalledTimes(3)
        const putCall = fetchMock.mock.calls[2]
        expect(putCall[1]?.method).toBe('PUT')
        const rawBody = typeof putCall[1]?.body === 'string' ? putCall[1].body : '{}'
        const putBody = JSON.parse(rawBody) as {
            sha: string
            content: string
            message: string
        }
        expect(putBody.sha).toBe('sha-1')
        const decoded = JSON.parse(decodeBase64Utf8(putBody.content)) as {
            version: number
            days: Array<{assignments: Record<string, string>}>
        }
        expect(decoded.version).toBe(3)
        expect(decoded.days[0].assignments['lv6-c7-r6']).toBe('ally-2')
    })

    it('останавливает публикацию с CONFLICT, если файл обновился через git push после загрузки', async () => {
        const plan = createDefaultPlanSnapshot()

        const fetchMock = vi.fn<typeof fetch>()
        // 1) load() получает sha-1
        fetchMock.mockResolvedValueOnce(
            new Response(
                JSON.stringify({
                    sha: 'sha-1',
                    content: encodeBase64Utf8(JSON.stringify(plan)),
                }),
                {status: 200},
            ),
        )
        // 2) при publish() GitHub уже имеет sha-999 (кто-то сделал git push)
        fetchMock.mockResolvedValueOnce(
            new Response(JSON.stringify({sha: 'sha-999'}), {status: 200}),
        )

        globalThis.fetch = fetchMock
        const repo = new GitHubMapPlanRepository('test-storage-conflict')
        const loaded = await repo.load(true)

        await expect(repo.publish(loaded, 'ghp_test_token', false)).rejects.toThrow(/CONFLICT:/)
        // PUT не вызывался!
        expect(fetchMock).toHaveBeenCalledTimes(2)
    })

    it('публикует валидный cities.json через PUT и отклоняет невалидный до запроса', async () => {
        const fetchMock = vi.fn<typeof fetch>()
        fetchMock.mockResolvedValueOnce(
            new Response(JSON.stringify({sha: 'cities-sha-1'}), {status: 200}),
        )
        fetchMock.mockResolvedValueOnce(
            new Response(JSON.stringify({content: {sha: 'cities-sha-2'}}), {status: 200}),
        )
        globalThis.fetch = fetchMock

        const repo = new GitHubMapPlanRepository('test-storage-cities')

        await expect(repo.publishCitiesSpec({}, 'ghp_test_token')).rejects.toThrow(/Верификация/)
        expect(fetchMock).not.toHaveBeenCalled()

        await repo.publishCitiesSpec(
            {
                'royal-city': {
                    id: 'royal-city',
                    name: 'Столица С43',
                    requiredResistance: '20 000 RES',
                },
            },
            'ghp_test_token',
        )

        expect(fetchMock).toHaveBeenCalledTimes(2)
        const putCall = fetchMock.mock.calls[1]
        const putUrl = typeof putCall[0] === 'string' ? putCall[0] : ''
        expect(putUrl).toContain('/contents/data/cities.json')
        expect(putCall[1]?.method).toBe('PUT')
    })
})
