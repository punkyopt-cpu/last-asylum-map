import {HashRouter, Route, Routes} from 'react-router'

import {FrozenMapPage} from '@/pages/frozen-map'
import {APP_ROUTES} from '@/shared/config/routes'

/**
 * Корневой компонент приложения с HashRouter для GitHub Pages:
 * `/` — публичный просмотр актуальной карты, `/#/change` — режим редактирования и публикации.
 */
export function App() {
    return (
        <HashRouter>
            <Routes>
                <Route
                    path={APP_ROUTES.home}
                    element={<FrozenMapPage initialReadOnly lockedReadOnly />}
                />
                <Route
                    path={APP_ROUTES.change}
                    element={<FrozenMapPage initialReadOnly={false} lockedReadOnly={false} />}
                />
            </Routes>
        </HashRouter>
    )
}
