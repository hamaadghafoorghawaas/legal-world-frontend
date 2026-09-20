import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { installAuthSessionInterceptor } from './utils/authSession'
import { installDismissibleToasts } from './utils/dismissibleToasts'
import './styles/global.css'
import './styles/mobile-menu.css'
import './styles/compact-responsive.css'

const savedTheme = window.localStorage.getItem('legal-world-theme')
document.documentElement.dataset.theme = savedTheme === 'light' ? 'light' : 'dark'
installAuthSessionInterceptor()
installDismissibleToasts()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
