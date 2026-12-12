import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Clock3, UserCheck, UserPlus, Users } from 'lucide-react'
import AdminSidebar from '../components/AdminSidebar'
import AdminTopbar from '../components/AdminTopbar'
import useStore from '../store/useStore'

function formatDateTime(value, fallback = 'Never seen') {
  if (!value) return fallback
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Unknown' : date.toLocaleString()
}

export default function AdminDashboard() {
  const getDashboardStats = useStore(state => state.getDashboardStatsAdmin)
  const [stats, setStats] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const loadStats = async () => {
    setIsLoading(true)
    setError('')
    try {
      setStats(await getDashboardStats())
    } catch (err) {
      console.error('Failed to fetch admin dashboard data:', err)
      setError(err.message || 'Could not load user activity.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadStats()
  }, [getDashboardStats])

  const cards = [
    {
      icon: Users,
      label: 'Registered accounts',
      value: stats?.totalUsers ?? 0,
      note: 'Business owners and team accounts',
      color: 'bg-blue-50 text-blue-700',
    },
    {
      icon: UserCheck,
      label: 'Seen in the last 30 days',
      value: stats?.activeUsersLast30Days ?? 0,
      note: 'Based on recorded app activity',
      color: 'bg-emerald-50 text-emerald-700',
    },
    {
      icon: UserPlus,
      label: 'Joined this month',
      value: stats?.newUsersThisMonth ?? 0,
      note: 'New account registrations',
      color: 'bg-violet-50 text-violet-700',
    },
  ]

  return (
    <div className="admin-app min-h-screen flex">
      <AdminSidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <AdminTopbar />
        <main className="admin-main flex-1 overflow-auto bg-slate-50 p-4 sm:p-6 lg:p-8">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">Platform overview</p>
              <h1 className="mt-1 text-3xl font-bold text-slate-900">Users &amp; businesses</h1>
              <p className="mt-2 text-sm text-slate-600">
                See who is using your product, their business contact details, and recent activity.
              </p>
            </div>
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Manage users <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>

          {error && (
            <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <span>{error}</span>
              <button type="button" onClick={loadStats} className="font-semibold underline underline-offset-2">
                Try again
              </button>
            </div>
          )}

          <section aria-label="User metrics" className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map(({ icon: Icon, label, value, note, color }) => (
              <article key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-600">{label}</p>
                    <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                      {isLoading ? '—' : Number(value).toLocaleString()}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">{note}</p>
                  </div>
                  <span className={`rounded-xl p-3 ${color}`}>
                    <Icon size={22} aria-hidden="true" />
                  </span>
                </div>
              </article>
            ))}
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Recently active accounts</h2>
                <p className="mt-1 text-sm text-slate-500">Select an account to view its business and inventory overview.</p>
              </div>
              <div className="inline-flex items-center gap-2 text-xs text-slate-500">
                <Clock3 size={15} aria-hidden="true" />
                Last seen updates when an account uses the app
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">User</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Business</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Contact</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Last seen</th>
                    <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Joined</th>
                    <th className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr><td colSpan="6" className="px-5 py-12 text-center text-sm text-slate-500">Loading user activity…</td></tr>
                  ) : stats?.recentUsers?.length ? (
                    stats.recentUsers.map(user => (
                      <tr key={user.id} className="hover:bg-slate-50">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">{user.fullName || 'Unnamed user'}</p>
                          <p className="mt-1 text-sm text-slate-500">{user.email || 'No email provided'}</p>
                        </td>
                        <td className="px-5 py-4 text-sm text-slate-700">{user.businessName || 'Business not provided'}</td>
                        <td className="px-5 py-4 text-sm text-slate-700">{user.phone || 'No phone provided'}</td>
                        <td className="px-5 py-4 text-sm text-slate-700">{formatDateTime(user.lastSeenAt || user.lastLogin)}</td>
                        <td className="px-5 py-4 text-sm text-slate-600">{formatDateTime(user.createdAt, 'Unknown')}</td>
                        <td className="px-5 py-4 text-right">
                          <Link
                            to={`/admin/users/${encodeURIComponent(user.id)}`}
                            className="font-semibold text-teal-700 hover:text-teal-900"
                          >
                            View profile
                          </Link>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan="6" className="px-5 py-12 text-center text-sm text-slate-500">No user accounts found yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
  )
}
