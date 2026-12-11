import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { TolgeeProvider } from '@tolgee/react'
import './index.css'
import App from './App.tsx'
import { ErrorBoundary } from './ErrorBoundary.tsx'
import { tolgee } from './i18n/tolgee.ts'
import { GameLoader } from './components'
import UnexpectedError from './components/UnexpectedError.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TolgeeProvider
      tolgee={tolgee}
      fallback={
        <div className="absolute inset-0 flex items-center justify-center bg-gray-950">
          <GameLoader />
        </div>
      }
    >
      <ErrorBoundary fallback={<UnexpectedError />}>
        <App />
      </ErrorBoundary>
    </TolgeeProvider>
  </StrictMode>,
)
