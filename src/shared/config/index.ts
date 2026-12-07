/**
 * Централизованная конфигурация окружения приложения.
 * Секреты и токены сюда не помещаются: токен публикации вводится офицером локально в браузере.
 */
export const APP_CONFIG = {
    devPort: 5173,
    apiBaseUrl: '',
    storageKey: 'last-asylum-frozen-era-map-v2',
    tokenSessionKey: 'last-asylum-gh-token',
    github: {
        owner: 'punkyopt-cpu',
        repo: 'last-asylum-map',
        branch: 'main',
        planFilePath: 'data/plan.json',
        citiesFilePath: 'data/cities.json',
    },
    mapCoordinateRange: {
        min: 1,
        max: 999,
        center: 500,
    },
    captureRules: {
        /** false = только прямое касание стороной (верх/низ/лево/право); true = включая диагонали */
        allowDiagonalAdjacency: false,
    },
} as const
