import React from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Home, Users, Box, FileText, ShoppingCart, BarChart2, Settings as SettingsIcon, History, X } from 'lucide-react'
import useStore from '../store/useStore'

const sections = [
  { title: 'Dashboard', icon: Home, to: '/dashboard' },
  { title: 'Products & inventory', icon: Box, to: '/items' },
  { title: 'Customers & suppliers', icon: Users, to: '/parties' },
  { title: 'New Sale', icon: FileText, to: '/sale/new' },
  { title: 'New Purchase', icon: ShoppingCart, to: '/purchase/new' },
  { title: 'Sales history', icon: History, to: '/sales' },
  { title: 'Purchase history', icon: History, to: '/purchases' },
  { title: 'Reports', icon: BarChart2, to: '/reports' },
  { title: 'Business profile', icon: Users, to: '/profile', ownerOnly: true },
  { title: 'Business settings', icon: SettingsIcon, to: '/settings', ownerOnly: true },
]

export default function Sidebar({ isOpen, onClose }) {
  const loc = useLocation()
  const currentUser = useStore(state => state.currentUser)
  const isOwner = currentUser?.role === 'OWNER'
  const visibleSections = sections.filter(section => !section.ownerOnly || isOwner)

  return (
    <>
      {isOpen && <button type="button" aria-label="Close navigation" onClick={onClose} className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" />}
      <aside className={`workspace-sidebar fixed inset-y-0 left-0 z-40 flex h-screen w-64 flex-col shadow-xl transition-transform duration-200 lg:translate-x-0 lg:shadow-none ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="workspace-sidebar-brand">
          <div className="workspace-sidebar-brand-row">
            <span className="workspace-sidebar-mark"><Box size={19} /></span>
            <div><h1>EasyInventory</h1><p>Business workspace</p></div>
            <button type="button" onClick={onClose} className="workspace-sidebar-close lg:hidden" aria-label="Close menu"><X size={19} /></button>
          </div>
        </div>
        <nav className="workspace-sidebar-nav" aria-label="Workspace navigation">
          <p className="workspace-sidebar-label">WORKSPACE</p>
          {visibleSections.map(section => {
            const Icon = section.icon
            const active = loc.pathname === section.to
            return (
              <Link
                key={section.to}
                to={section.to}
                onClick={onClose}
                className={`workspace-nav-link ${active ? 'is-active' : ''}`}
              >
                <Icon size={17} />
                <span>{section.title}</span>
              </Link>
            )
          })}
        </nav>
        <Link
          to="/settings?tab=account#business-logo"
          onClick={onClose}
          className="workspace-sidebar-account workspace-sidebar-account-link"
          aria-label="Open business logo settings"
        >
          <span className="workspace-account-avatar">
            {currentUser?.logoUrl ? (
              <img src={currentUser.logoUrl} alt="" className="h-full w-full rounded-full object-contain p-1" />
            ) : (
              (currentUser?.fullName || currentUser?.businessName || 'U').charAt(0).toUpperCase()
            )}
          </span>
          <div className="workspace-account-copy">
            <strong>{currentUser?.businessName || currentUser?.fullName || 'My workspace'}</strong>
            <span>{currentUser?.role === 'MANAGER' ? 'Manager account' : 'Business account'}</span>
          </div>
        </Link>
      </aside>
    </>
  )
}

