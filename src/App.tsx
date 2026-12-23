import type { CSSProperties } from 'react'
import { href, NAV_ROUTES } from './routes'
import { useRoute } from './useRoute'
import { WardrobePage } from './modules/wardrobe/WardrobePage'
import { UploadHost } from './modules/wardrobe/UploadHost'
import { OutfitBuilderPage } from './modules/builder/OutfitBuilderPage'
import { SavedOutfitsPage } from './modules/saved/SavedOutfitsPage'
import { SettingsPage } from './modules/settings/SettingsPage'

export function App() {
  const { id, params } = useRoute()
  const tab = NAV_ROUTES.findIndex((r) => r.id === id)
  return (
    <>
      <header className="topbar">
        <a href={href('armario')} className="wordmark" aria-label="ArmarIA, ir al armario">
          ARMARIA
        </a>
        <a href={href('ajustes')} className="label" aria-current={id === 'ajustes' ? 'page' : undefined}>
          Ajustes
        </a>
      </header>
      <main className="app-main">
        {/* La clave hace que cada pantalla entre con su animación al cambiar de módulo o de ficha */}
        <div key={[id, ...params].join('/')} className="screen-in">
          {id === 'armario' && <WardrobePage params={params} />}
          {id === 'outfit' && <OutfitBuilderPage />}
          {id === 'guardados' && <SavedOutfitsPage params={params} />}
          {id === 'ajustes' && <SettingsPage />}
        </div>
      </main>
      <nav className="tabbar" aria-label="Principal" style={{ '--i': Math.max(tab, 0), '--n': NAV_ROUTES.length } as CSSProperties}>
        {/* Bloque negro que se desliza bajo la pestaña activa; en Ajustes no hay pestaña activa y no se ve */}
        <span className={tab < 0 ? 'tabbar__slider is-off' : 'tabbar__slider'} aria-hidden="true" />
        <ul>
          {NAV_ROUTES.map((r) => (
            <li key={r.id}>
              <a href={href(r.id)} className="label" aria-current={id === r.id ? 'page' : undefined}>
                {r.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <UploadHost />
    </>
  )
}
