import { href, NAV_ROUTES } from './routes'
import { useRoute } from './useRoute'
import { WardrobePage } from './modules/wardrobe/WardrobePage'
import { UploadHost } from './modules/wardrobe/UploadHost'
import { OutfitBuilderPage } from './modules/builder/OutfitBuilderPage'
import { SavedOutfitsPage } from './modules/saved/SavedOutfitsPage'
import { SettingsPage } from './modules/settings/SettingsPage'

export function App() {
  const { id, params } = useRoute()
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
        {id === 'armario' && <WardrobePage params={params} />}
        {id === 'outfit' && <OutfitBuilderPage />}
        {id === 'guardados' && <SavedOutfitsPage params={params} />}
        {id === 'ajustes' && <SettingsPage />}
      </main>
      <nav className="tabbar" aria-label="Principal">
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
