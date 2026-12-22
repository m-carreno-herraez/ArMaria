import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { setupPwa } from './pwa'
import { Splash } from './ui/Splash'
import './styles/tokens.css'
import './styles/components.css'
import './styles/screens.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <Splash />
  </StrictMode>,
)

setupPwa()
