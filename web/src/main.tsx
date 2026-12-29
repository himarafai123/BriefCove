import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/manrope'
import './styles/base.css'
import './styles/shell.css'
import './styles/dashboard.css'
import './styles/features.css'
import './styles/responsive.css'
import { App } from './App'
const client = new QueryClient({ defaultOptions: { queries: { staleTime: 10000, retry: 1 } } })
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={client}>
    <App />
  </QueryClientProvider>,
)
