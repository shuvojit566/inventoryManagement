import React, { useEffect } from 'react'
import { useState } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import Topbar from './components/Topbar'
import Dashboard from './pages/Dashboard'
import SaleNew from './pages/SaleNew'
import PurchaseNew from './pages/PurchaseNew'
import TransactionHistory from './pages/TransactionHistory'
import Reports from './pages/Reports'
import Settings from './pages/Settings'
import ProductsManagement from './pages/ProductsManagement'
import CustomersManagement from './pages/CustomersManagement'
import BillView from './pages/BillView'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import AdminLogin from './pages/AdminLogin'
import AdminDashboard from './pages/AdminDashboard'
import AdminAnalytics from './pages/AdminAnalytics'
import AdminUsers from './pages/AdminUsers'
import AdminUserDetails from './pages/AdminUserDetails'
import AdminSettings from './pages/AdminSettings'
import useStore from './store/useStore'
import { AlertTriangle, X } from 'lucide-react'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route
        path="/login"
        element={
          <GuestGuard>
            <Login />
          </GuestGuard>
        }
      />
      <Route
        path="/register"
        element={
          <GuestGuard>
            <Register />
          </GuestGuard>
        }
      />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/bill/:token" element={<BillView />} />

      {/* Admin Routes */}
      <Route
        path="/admin/login"
        element={
          <AdminGuestGuard>
            <AdminLogin />
          </AdminGuestGuard>
        }
      />
      <Route
        path="/admin/dashboard"
        element={
          <AdminProtectedRoute>
            <AdminDashboard />
          </AdminProtectedRoute>
        }
      />
      <Route
        path="/admin/users"
        element={
          <AdminProtectedRoute>
            <AdminUsers />
          </AdminProtectedRoute>
        }
      />
      <Route
        path="/admin/users/:userId"
        element={
          <AdminProtectedRoute>
            <AdminUserDetails />
          </AdminProtectedRoute>
        }
      />
      <Route
        path="/admin/analytics"
        element={
          <AdminProtectedRoute>
            <AdminAnalytics />
          </AdminProtectedRoute>
        }
      />
      <Route
        path="/admin/settings"
        element={
          <AdminProtectedRoute>
            <AdminSettings />
          </AdminProtectedRoute>
        }
      />

      {/* User Routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <MainLayout>
              <Dashboard />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/items"
        element={
          <ProtectedRoute>
            <MainLayout>
              <ProductsManagement />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/parties"
        element={
          <ProtectedRoute>
            <MainLayout>
              <CustomersManagement />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/sale/new"
        element={
          <ProtectedRoute>
            <MainLayout>
              <SaleNew />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/purchase/new"
        element={
          <ProtectedRoute>
            <MainLayout>
              <PurchaseNew />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/sales"
        element={
          <ProtectedRoute>
            <MainLayout>
              <TransactionHistory type="sales" />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/purchases"
        element={
          <ProtectedRoute>
            <MainLayout>
              <TransactionHistory type="purchases" />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/reports"
        element={
          <ProtectedRoute>
            <MainLayout>
              <Reports />
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <MainLayout>
              <RoleRestrictedRoute>
                <Settings />
              </RoleRestrictedRoute>
            </MainLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={<Navigate to="/settings?tab=profile" replace />}
      />
      <Route
        path="/manage-users"
        element={
          <ProtectedRoute>
            <MainLayout>
              <RoleRestrictedRoute>
                <Settings />
              </RoleRestrictedRoute>
            </MainLayout>
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function ProtectedRoute({ children }) {
  const currentUser = useStore(state => state.currentUser)
  const location = useLocation()
  if (!currentUser || currentUser.role === 'ADMIN') {
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  return children
}

function RoleRestrictedRoute({ children }) {
  const currentUser = useStore(state => state.currentUser)
  const location = useLocation()
  const setToast = useStore(state => state.setToast)
  const restrictedPaths = ['/profile', '/settings', '/manage-users']
  const isRestricted = currentUser?.role === 'MANAGER' && restrictedPaths.includes(location.pathname)

  useEffect(() => {
    if (isRestricted) {
      setToast('Access Restricted: Profile management is restricted to Owners.')
    }
  }, [isRestricted, setToast])

  if (!currentUser) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (isRestricted) {
    return <Navigate to="/dashboard" replace />
  }

  return children
}

function AdminProtectedRoute({ children }) {
  const currentUser = useStore(state => state.currentUser)
  const location = useLocation()
  if (!currentUser || currentUser.role !== 'ADMIN') {
    return <Navigate to="/admin/login" state={{ from: location }} replace />
  }
  return children
}

function GuestGuard({ children }) {
  const currentUser = useStore(state => state.currentUser)
  if (currentUser && currentUser.role !== 'ADMIN') {
    return <Navigate to="/dashboard" replace />
  }
  return children
}

function AdminGuestGuard({ children }) {
  const currentUser = useStore(state => state.currentUser)
  if (currentUser && currentUser.role === 'ADMIN') {
    return <Navigate to="/admin/dashboard" replace />
  }
  if (currentUser) {
    return <Navigate to="/dashboard" replace />
  }
  return children
}

function MainLayout({ children }) {
  const toastMessage = useStore(state => state.toastMessage)
  const clearToast = useStore(state => state.clearToast)
  const setToast = useStore(state => state.setToast)
  const products = useStore(state => state.products)
  const settings = useStore(state => state.settings)
  const currentUser = useStore(state => state.currentUser)
  const getLowStockProducts = useStore(state => state.getLowStockProducts)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [lowStockAlerts, setLowStockAlerts] = useState([])
  const ownerId = currentUser?.role === 'MANAGER'
    ? currentUser.managedOwnerId || currentUser.createdBy || currentUser.id
    : currentUser?.id
  const intervalHours = Number(settings.lowStockReminderIntervalHours)
  const reminderIntervalMs = (Number.isFinite(intervalHours) && intervalHours > 0 ? intervalHours : 24) * 60 * 60 * 1000

  useEffect(() => {
    if (!toastMessage) return
    const timer = window.setTimeout(() => clearToast(), 4000)
    return () => window.clearTimeout(timer)
  }, [toastMessage, clearToast])

  useEffect(() => {
    if (!ownerId) {
      setLowStockAlerts([])
      return undefined
    }

    const storageKey = `inventory-low-stock-reminders-${ownerId}`
    let timer
    let active = true

    const checkReminders = () => {
      if (!active) return

      const now = Date.now()
      const lowProducts = getLowStockProducts()
      const lowProductIds = new Set(lowProducts.map(product => String(product.id)))
      let previousReminders = {}
      try {
        const savedReminders = window.localStorage.getItem(storageKey)
        previousReminders = savedReminders ? JSON.parse(savedReminders) : {}
      } catch (error) {
        console.error('Could not read low-stock reminder schedule.', error)
      }
      if (!previousReminders || typeof previousReminders !== 'object' || Array.isArray(previousReminders)) {
        previousReminders = {}
      }

      const nextReminders = {}
      const dueProducts = []
      lowProducts.forEach(product => {
        const id = String(product.id)
        const lastReminder = Number(previousReminders[id])
        if (!Number.isFinite(lastReminder) || now - lastReminder >= reminderIntervalMs) {
          dueProducts.push(product)
          nextReminders[id] = now
        } else {
          nextReminders[id] = lastReminder
        }
      })

      const scheduleChanged = Object.keys(previousReminders).length !== Object.keys(nextReminders).length
        || Object.keys(nextReminders).some(id => previousReminders[id] !== nextReminders[id])
      if (scheduleChanged) {
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(nextReminders))
        } catch (error) {
          console.error('Could not save low-stock reminder schedule.', error)
          setToast('Low-stock reminder timing could not be saved in this browser.')
        }
      }

      setLowStockAlerts(current => {
        const currentAlerts = current.filter(product => lowProductIds.has(String(product.id)))
        return [
          ...currentAlerts.filter(product => !dueProducts.some(due => due.id === product.id)),
          ...dueProducts,
        ]
      })

      const nextReminderAt = Object.values(nextReminders).reduce((soonest, timestamp) => {
        const nextTime = Number(timestamp) + reminderIntervalMs
        return Math.min(soonest, nextTime)
      }, Infinity)
      if (Number.isFinite(nextReminderAt)) {
        timer = window.setTimeout(checkReminders, Math.max(1000, nextReminderAt - Date.now()))
      }
    }

    checkReminders()
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [ownerId, getLowStockProducts, products, settings, reminderIntervalMs, setToast])

  return (
    <div className="workspace-app h-screen flex overflow-hidden">
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      <div className="workspace-content min-w-0 flex-1 flex flex-col">
        <Topbar onOpenMenu={() => setIsSidebarOpen(true)} />
        <main className="workspace-main min-h-0 min-w-0 flex-1 overflow-y-auto p-3 sm:p-4">{children}</main>
      </div>
      {toastMessage ? (
        <div className="fixed bottom-4 left-4 right-4 z-50 max-w-sm rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 shadow-lg text-sm text-amber-900 flex items-start gap-3 sm:left-auto">
          <span>{toastMessage}</span>
          <button type="button" onClick={clearToast} className="font-semibold">×</button>
        </div>
      ) : null}
      {lowStockAlerts.length > 0 ? (
        <section
          aria-live="polite"
          aria-label="Low-stock notifications"
          className="fixed right-4 top-20 z-50 w-[calc(100%-2rem)] max-w-sm rounded-xl border border-red-300 bg-white shadow-xl"
        >
          <div className="flex items-start gap-3 rounded-t-xl bg-red-50 px-4 py-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold text-red-900">Low stock alert</h2>
              <p className="mt-0.5 text-xs text-red-700">These products need restocking:</p>
            </div>
            <button type="button" onClick={() => setLowStockAlerts([])} className="rounded p-1 text-red-700 hover:bg-red-100" aria-label="Dismiss low-stock notifications">
              <X size={16} />
            </button>
          </div>
          <ul className="max-h-56 divide-y divide-red-100 overflow-y-auto px-4">
            {lowStockAlerts.map(product => (
              <li key={product.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="truncate font-medium text-gray-800">{product.name}</span>
                <span className="shrink-0 font-semibold text-red-700">{product.stock} left</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}

export default App
