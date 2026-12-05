import { Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import MainLayout from './layouts/MainLayout'
import { appRoutes } from './routes/appRoutes'
import { canAccessRoute } from './data/workspaceAccess'
import PublicWebsite from './pages/PublicWebsite'
import NotFound from './pages/NotFound'
import { initializeAnalytics, subscribeAnalyticsSettings, trackPageView } from './utils/analytics'

function App() {
  const location = useLocation()

  useEffect(() => {
    initializeAnalytics()
    return subscribeAnalyticsSettings(() => initializeAnalytics())
  }, [])

  useEffect(() => {
    trackPageView(`${location.pathname}${location.search}`)
  }, [location.pathname, location.search])

  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<PublicWebsite page="home" />} />
        {appRoutes.map(({ path, element }) => (
          <Route
            key={path}
            path={path}
            element={canAccessRoute(path) ? <Suspense fallback={<div className="route-loading" />}>{element}</Suspense> : <Navigate to="/dashboard" replace />}
          />
        ))}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

export default App
