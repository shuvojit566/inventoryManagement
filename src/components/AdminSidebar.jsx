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
      <button type="button" onClick={() => setIsOpen(true)} aria-label="Open admin menu" className="fixed left-3 top-3 z-30 rounded-lg bg-slate-900 p-2 text-white shadow lg:hidden"><Menu className="h-5 w-5" /></button>
      {isOpen && <button type="button" aria-label="Close admin navigation" onClick={() => setIsOpen(false)} className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-900 text-white shadow-xl transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:shadow-none ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="p-6 border-b border-slate-700">
        <div className="flex items-center justify-between gap-3"><h1 className="text-2xl font-bold">Admin Portal</h1><button type="button" onClick={() => setIsOpen(false)} aria-label="Close admin menu" className="p-1 lg:hidden"><X className="h-5 w-5" /></button></div>
        <p className="text-sm text-slate-400 mt-1">System Management</p>
      </div>

      <nav className="flex-1 overflow-y-auto p-4 space-y-2">
        {menuItems.map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setIsOpen(false)}
              className={`flex items-center gap-3 px-4 py-2 rounded-lg transition-colors ${
                isActive(item.path)
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>

      <div className="p-4 border-t border-slate-700">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-4 py-2 rounded-lg text-slate-300 hover:bg-red-600 hover:text-white transition-colors"
        >
          <LogOut className="w-5 h-5" />
          <span>Logout</span>
        </button>
      </div>
      </aside>
    </>
  )
}
