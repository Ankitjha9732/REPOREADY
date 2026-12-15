import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import './index.css'
import App from './App.jsx'
import { queryClient } from './lib/queryClient'
import { AuthProvider } from './hooks/useAuth'
import { API_CONFIG_ERROR } from './config/api'

function ConfigErrorScreen({ message }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4 text-center">
      <div className="max-w-md space-y-3">
        <h1 className="heading-4 text-text">Configuration required</h1>
        <p className="body text-text-muted">{message}</p>
        <p className="text-sm text-text-muted">
          Set <code className="font-mono">VITE_BACKEND_URL</code> to the backend URL and rebuild.
        </p>
      </div>
    </div>
  )
}

const root = createRoot(document.getElementById('root'))

if (API_CONFIG_ERROR) {
  root.render(<ConfigErrorScreen message={API_CONFIG_ERROR} />)
} else {
  root.render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </QueryClientProvider>
    </StrictMode>,
  )
}
