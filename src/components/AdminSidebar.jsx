import React, { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { BarChart3, Users, LogOut, Settings, Home, Menu, X } from 'lucide-react'
import useStore from '../store/useStore'

export default function AdminSidebar() {
  const location = useLocation()
  const logout = useStore(state => state.logout)
  const [isOpen, setIsOpen] = useState(false)

  const isActive = (path) => location.pathname === path

  const handleLogout = () => {
    logout()
  }

  const menuItems = [
    { icon: Home, label: 'Dashboard', path: '/admin/dashboard' },
    { icon: Users, label: 'Users', path: '/admin/users' },
    { icon: BarChart3, label: 'Analytics', path: '/admin/analytics' },
    { icon: Settings, label: 'Settings', path: '/admin/settings' },
  ]

  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)} aria-label="Open admin menu" className="admin-menu-button fixed left-3 top-3 z-30 rounded-lg bg-slate-900 p-2 text-white shadow lg:hidden"><Menu className="h-5 w-5" /></button>
      {isOpen && <button type="button" aria-label="Close admin navigation" onClick={() => setIsOpen(false)} className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden" />}
      <aside className={`admin-sidebar fixed inset-y-0 left-0 z-40 flex w-64 flex-col text-white shadow-xl transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:shadow-none ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="admin-sidebar-brand">
        <div className="admin-sidebar-brand-row">
          <span className="admin-sidebar-mark"><Home size={18} /></span>
          <div><h1>Admin Portal</h1><p>System management</p></div>
          <button type="button" onClick={() => setIsOpen(false)} aria-label="Close admin menu" className="admin-sidebar-close lg:hidden"><X className="h-5 w-5" /></button>
        </div>
      </div>

      <nav className="admin-sidebar-nav">
        <p className="admin-sidebar-label">ADMINISTRATION</p>
        {menuItems.map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setIsOpen(false)}
              className={`admin-nav-link flex items-center gap-3 px-4 py-2 rounded-lg transition-colors ${
                isActive(item.path)
                  ? 'is-active'
                  : ''
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>

      <div className="admin-sidebar-footer">
        <button
          onClick={handleLogout}
          className="admin-logout-button flex items-center gap-3 w-full px-4 py-2 rounded-lg transition-colors"
        >
          <LogOut className="w-5 h-5" />
          <span>Logout</span>
        </button>
      </div>
      </aside>
    </>
  )
}
