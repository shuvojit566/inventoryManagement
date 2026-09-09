import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Home, Users, Box, FileText, ShoppingCart, BarChart2, Settings as SettingsIcon, X } from 'lucide-react'
import Logo from './Logo'
import useStore from '../store/useStore'

const sections = [
  { title: 'Dashboard', icon: Home, to: '/dashboard' },
  { title: 'Products', icon: Box, to: '/items' },
  { title: 'Parties', icon: Users, to: '/parties' },
  { title: 'New Sale', icon: FileText, to: '/sale/new' },
  { title: 'New Purchase', icon: ShoppingCart, to: '/purchase/new' },
  { title: 'Reports', icon: BarChart2, to: '/reports' },
  { title: 'Profile', icon: Users, to: '/profile' },
  { title: 'Settings', icon: SettingsIcon, to: '/settings' },
]

export default function Sidebar({ isOpen, onClose }) {
  const loc = useLocation()
  const currentUser = useStore(state => state.currentUser)
  const isOwner = currentUser?.role === 'OWNER'
  const visibleSections = sections.filter(section => isOwner || !['Profile', 'Settings'].includes(section.title))

  return (
    <>
      {isOpen && <button type="button" aria-label="Close navigation" onClick={onClose} className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex h-screen w-64 flex-col border-r bg-white shadow-xl transition-transform duration-200 lg:sticky lg:top-0 lg:z-auto lg:translate-x-0 lg:shadow-none ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="p-4 border-b">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-lg font-bold text-gray-900">EasyInventory</h1>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Close menu"><X size={20} /></button>
        </div>
        <p className="text-xs text-gray-500 mt-1">Inventory Management</p>
      </div>
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {visibleSections.map(s => {
          const Icon = s.icon
          const active = loc.pathname === s.to
          return (
            <Link
              key={s.to}
              to={s.to}
              onClick={onClose}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg font-medium text-sm transition ${
                active
                  ? 'bg-sky-50 text-sky-700 border-l-4 border-sky-600 pl-3'
                  : 'text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Icon size={18} />
              <span>{s.title}</span>
            </Link>
          )
        })}
      </nav>
      <div className="p-4 border-t bg-gray-50 text-xs text-gray-600">
        {currentUser?.role ? <div className="font-medium text-slate-700">Role: {currentUser.role}</div> : null}
      </div>
      </aside>
    </>
  )
}

