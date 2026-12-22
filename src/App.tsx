import { href, ROUTES } from './routes'
import { useRoute } from './useRoute'
import { WardrobePage } from './modules/wardrobe/WardrobePage'
import { OutfitBuilderPage } from './modules/builder/OutfitBuilderPage'
import { SavedOutfitsPage } from './modules/saved/SavedOutfitsPage'
import { SettingsPage } from './modules/settings/SettingsPage'

export function App() {
  const { id, params } = useRoute()
  return (
    <>
      <nav aria-label="Principal">
        <ul>
          {ROUTES.map((r) => (
            <li key={r.id}>
              <a href={href(r.id)} aria-current={id === r.id ? 'page' : undefined}>
                {r.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <main>
        {id === 'armario' && <WardrobePage params={params} />}
        {id === 'outfit' && <OutfitBuilderPage />}
        {id === 'guardados' && <SavedOutfitsPage />}
        {id === 'ajustes' && <SettingsPage />}
      </main>
    </>
  )
}
