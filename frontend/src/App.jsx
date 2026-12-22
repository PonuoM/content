import ChannelPage from './pages/ChannelPage'
import ManageHomePage from './pages/ManageHomePage'
import { Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { CompanyProvider } from './contexts/CompanyContext'
import Layout from './components/layout/Layout'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import MyClipsPage from './pages/MyClipsPage'
import AllClipsPage from './pages/AllClipsPage'
import GalleryPage from './pages/GalleryPage'
import WatchPage from './pages/WatchPage'
import StudioPage from './pages/StudioPage'
import StudioInsightsPage from './pages/StudioInsightsPage'
import ActiveTestsPage from './pages/ActiveTestsPage'
import ResultsPage from './pages/ResultsPage'
import ReportsPage from './pages/ReportsPage'
import EmployeeReportPage from './pages/EmployeeReportPage'
import UsersPage from './pages/UsersPage'
import BackupPage from './pages/BackupPage'
import PlantsPage from './pages/PlantsPage'
import ContentTypesPage from './pages/ContentTypesPage'
import ProductsPage from './pages/ProductsPage'
import PagesPage from './pages/PagesPage'
import CompaniesPage from './pages/CompaniesPage'

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex-center" style={{ minHeight: '100vh' }}>
        <p style={{ fontFamily: 'var(--font-family)', color: 'var(--text-secondary)' }}>
          กำลังตรวจสอบ...
        </p>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return children
}

function AppRoutes() {
  const { user } = useAuth()

  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to="/" replace /> : <LoginPage />}
      />
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="my-clips" element={<MyClipsPage />} />
        <Route path="all-clips" element={<AllClipsPage />} />
        <Route path="watch/:id" element={<WatchPage />} />
        <Route path="channel/:id" element={<ChannelPage />} />
        <Route path="gallery/:id" element={<GalleryPage />} />
        <Route path="studio" element={<StudioPage />} />
        <Route path="studio/content" element={<MyClipsPage />} />
        <Route path="studio/insights" element={<StudioInsightsPage />} />
        <Route path="active-tests" element={<ActiveTestsPage />} />
        <Route path="results" element={<ResultsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="reports/employee" element={<EmployeeReportPage />} />
        <Route path="manage" element={<ManageHomePage />} />
        <Route path="manage/users" element={<UsersPage />} />
        <Route path="manage/backup" element={<BackupPage />} />
        <Route path="manage/content-types" element={<ContentTypesPage />} />
        <Route path="manage/plants" element={<PlantsPage />} />
        <Route path="manage/products" element={<ProductsPage />} />
        <Route path="manage/pages" element={<PagesPage />} />
        <Route path="manage/companies" element={<CompaniesPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <CompanyProvider>
        <AppRoutes />
        <Toaster 
          position="top-right" 
          toastOptions={{ 
            style: { fontFamily: 'var(--font-family)', fontSize: '0.875rem' },
            success: { iconTheme: { primary: 'var(--accent-green)', secondary: 'white' } },
            error: { iconTheme: { primary: '#e11d48', secondary: 'white' } }
          }} 
        />
      </CompanyProvider>
    </AuthProvider>
  )
}
