import React from 'react'
import { Clock, User, ShieldCheck } from 'lucide-react'
import useStore from '../store/useStore'

export default function AdminTopbar() {
  const currentUser = useStore(state => state.currentUser)

  const currentTime = new Date().toLocaleTimeString()

  return (
    <header className="admin-topbar flex items-center justify-between border-b border-slate-200 bg-white py-4 pl-16 pr-3 sm:px-6">
      <div className="admin-topbar-date flex items-center gap-2 text-slate-600">
        <Clock className="w-4 h-4" />
        <span className="text-sm">{currentTime}</span>
      </div>

      <div className="flex items-center gap-4">
        <div className="admin-topbar-user flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-lg">
          <span className="admin-topbar-avatar"><ShieldCheck size={15} /></span>
          <User className="w-4 h-4 text-slate-600" />
          <span className="hidden text-sm font-medium text-slate-700 sm:inline">{currentUser?.fullName}</span>
        </div>
      </div>
    </header>
  )
}
