import { Navigate, Route, Routes } from 'react-router-dom'
import MainLayout from './layouts/MainLayout'
import { appRoutes } from './routes/appRoutes'
import { canAccessRoute } from './data/workspaceAccess'

function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        {appRoutes.map(({ path, element }) => (
          <Route
            key={path}
            path={path}
            element={canAccessRoute(path) ? element : <Navigate to="/dashboard" replace />}
          />
        ))}
      </Route>
    </Routes>
  )
}

export default App
