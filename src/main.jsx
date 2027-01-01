import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider, useRouteError } from 'react-router-dom'
import App from './App.jsx'
import { installAuthSessionInterceptor } from './utils/authSession'
import { installDismissibleToasts } from './utils/dismissibleToasts'
import { startTheme } from './utils/theme'
import './styles/global.css'
import './styles/mobile-menu.css'
import './styles/new-design.css'

startTheme()
installAuthSessionInterceptor()
installDismissibleToasts()

// A data router, because only that can hold back the browser's Back button
// (useBlocker). App still has all the routes. The router's own crash page shows
// a stack trace, so errors are passed on instead.
const router = createBrowserRouter([{ path: '*', element: <App />, ErrorBoundary: () => { throw useRouteError() } }])

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
