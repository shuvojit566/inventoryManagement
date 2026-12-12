import React, { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import SettingsPanel from '../components/SettingsPanel'
import DeleteAccountModal from '../components/DeleteAccountModal'
import useStore from '../store/useStore'
import Profile from './Profile'
import { toNumber } from '../utils/math'
import { Settings as SettingsIcon, Package, Users, Store, IndianRupee, Trash2, Upload, X } from 'lucide-react'

const MAX_LOGO_FILE_SIZE = 5 * 1024 * 1024
const MAX_LOGO_DATA_SIZE = 64 * 1024

function encodeBlobAsDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('Could not read the business logo.'))
    reader.readAsDataURL(blob)
  })
}

async function compressBusinessLogo(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a PNG, JPEG, or WebP image.')
  }
  if (file.size > MAX_LOGO_FILE_SIZE) {
    throw new Error('The image must be smaller than 5 MB.')
  }

  const imageUrl = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = imageUrl
    await new Promise((resolve, reject) => {
      image.onload = resolve
      image.onerror = () => reject(new Error('Could not load the selected image.'))
    })

    const canvas = document.createElement('canvas')
    const maxDimension = 512
    const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight))
    let width = Math.max(1, Math.round(image.naturalWidth * scale))
    let height = Math.max(1, Math.round(image.naturalHeight * scale))

    for (let resize = 0; resize < 4; resize += 1) {
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Image processing is unavailable in this browser.')
      context.drawImage(image, 0, 0, width, height)

      for (const quality of [0.82, 0.68, 0.54, 0.4]) {
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality))
        if (!blob || blob.type !== 'image/webp') {
          throw new Error('This browser cannot process the image. Try another browser.')
        }
        if (blob.size <= MAX_LOGO_DATA_SIZE) {
          return await encodeBlobAsDataUrl(blob)
        }
      }

      width = Math.max(1, Math.round(width * 0.75))
      height = Math.max(1, Math.round(height * 0.75))
    }

    throw new Error('Could not compress this image enough. Try a simpler or smaller logo.')
  } finally {
    URL.revokeObjectURL(imageUrl)
  }
}

export default function Settings() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab')
  const [activeTab, setActiveTab] = useState(() => ['account', 'profile'].includes(requestedTab) ? requestedTab : 'general')
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [managerForm, setManagerForm] = useState({ fullName: '', email: '', temporaryPassword: '' })
  const [managerFeedback, setManagerFeedback] = useState({ type: '', message: '' })
  const [isCreatingManager, setIsCreatingManager] = useState(false)
  const [managers, setManagers] = useState([])
  const [logoDraft, setLogoDraft] = useState('')
  const [logoMessage, setLogoMessage] = useState(null)
  const [logoSaving, setLogoSaving] = useState(false)
  const [logoProcessing, setLogoProcessing] = useState(false)
  const logoInputRef = React.useRef(null)
  const store = useStore()
  const isOwner = store.currentUser?.role === 'OWNER'
  const savedLogo = store.currentUser?.logoUrl || ''
  const logoChanged = logoDraft !== savedLogo

  useEffect(() => {
    setLogoDraft(savedLogo)
  }, [store.currentUser?.id, savedLogo])

  const userData = {
    products: store.products.length,
    customers: store.customers.length,
    sales: store.sales.length,
    purchases: store.purchases.length,
    expenses: store.expenses.length,
  }

  const handleTabChange = tab => {
    setActiveTab(tab)
    const nextParams = new URLSearchParams(searchParams)
    if (tab === 'account' || tab === 'profile') {
      nextParams.set('tab', tab)
    } else {
      nextParams.delete('tab')
    }
    setSearchParams(nextParams, { replace: true })
  }

  const ManagementCard = ({ icon: Icon, title, description, action, actionText, loading = false }) => (
    <div className="bg-white border rounded-lg p-4 flex items-start justify-between hover:shadow-md transition">
      <div className="flex items-start gap-3">
        <div className="p-2 bg-sky-100 rounded">
          <Icon className="w-5 h-5 text-sky-600" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
          <p className="text-xs text-gray-600 mt-1">{description}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={action}
        disabled={loading}
        className="px-3 py-1 text-xs bg-sky-600 hover:bg-sky-700 disabled:bg-gray-400 text-white rounded transition"
      >
        {loading ? 'Loading...' : actionText}
      </button>
    </div>
  )

  const handleCreateManager = async event => {
    event.preventDefault()
    if (!managerForm.fullName || !managerForm.email || !managerForm.temporaryPassword) {
      setManagerFeedback({ type: 'error', message: 'Please fill in all fields.' })
      return
    }

    try {
      setIsCreatingManager(true)
      setManagerFeedback({ type: '', message: '' })
      await store.createManager(managerForm)
      setManagerFeedback({ type: 'success', message: 'Manager account created successfully.' })
      setManagerForm({ fullName: '', email: '', temporaryPassword: '' })
      await loadManagers()
    } catch (error) {
      setManagerFeedback({ type: 'error', message: error.message || 'Failed to create manager account.' })
    } finally {
      setIsCreatingManager(false)
    }
  }

  const handleLogoFileChange = async event => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setLogoMessage(null)
    setLogoProcessing(true)
    try {
      setLogoDraft(await compressBusinessLogo(file))
    } catch (error) {
      setLogoMessage({ type: 'error', text: error.message })
    } finally {
      setLogoProcessing(false)
    }
  }

  const handleSaveLogo = async () => {
    setLogoSaving(true)
    setLogoMessage(null)
    try {
      await store.updateProfile({ logoUrl: logoDraft })
      setLogoMessage({ type: 'success', text: logoDraft ? 'Business logo saved.' : 'Business logo removed.' })
    } catch (error) {
      setLogoMessage({ type: 'error', text: error.message || 'Could not save the business logo.' })
    } finally {
      setLogoSaving(false)
    }
  }

  const loadManagers = async () => {
    if (!store.currentUser?.id) return
    try {
      const sessionRaw = window.localStorage.getItem('inventory-session') || window.sessionStorage.getItem('inventory-session')
      const session = sessionRaw ? JSON.parse(sessionRaw) : null
      const userId = session?.id || session?.userId || store.currentUser.id

      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:4000'}/users?role=MANAGER`, {
        headers: {
          Authorization: `Bearer ${userId}`,
          'X-User-Id': userId,
        },
      })
      const data = await response.json()
      if (Array.isArray(data)) {
        setManagers(data.filter(manager => (manager.managedOwnerId || manager.createdBy) === store.currentUser.id))
      }
    } catch (error) {
      console.error('Failed to load managers', error)
    }
  }

  useEffect(() => {
    if (isOwner) {
      loadManagers()
    }
  }, [isOwner, store.currentUser?.id])

  useEffect(() => {
    if (requestedTab === 'account' || requestedTab === 'profile') {
      setActiveTab(requestedTab)
    }
  }, [requestedTab])

  useEffect(() => {
    if (activeTab !== 'account' || location.hash !== '#business-logo') return
    const frame = window.requestAnimationFrame(() => {
      document.getElementById('business-logo')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [activeTab, location.hash])

  return (
    <div className="space-y-6">
      {/* Tab Navigation */}
      <div className="flex gap-2 border-b bg-white rounded-t-lg -m-4 mb-0 overflow-x-auto">
        <button
          onClick={() => handleTabChange('general')}
          className={`px-4 py-3 font-medium text-sm border-b-2 transition whitespace-nowrap ${
            activeTab === 'general'
              ? 'border-sky-600 text-sky-600'
              : 'border-transparent text-gray-600 hover:text-gray-900'
          }`}
        >
          <SettingsIcon className="w-4 h-4 inline mr-2" />
          General Settings
        </button>
        <button
          onClick={() => handleTabChange('manage')}
          className={`px-4 py-3 font-medium text-sm border-b-2 transition whitespace-nowrap ${
            activeTab === 'manage'
              ? 'border-sky-600 text-sky-600'
              : 'border-transparent text-gray-600 hover:text-gray-900'
          }`}
        >
          <Package className="w-4 h-4 inline mr-2" />
          Manage Data
        </button>
        <button
          onClick={() => handleTabChange('account')}
          className={`px-4 py-3 font-medium text-sm border-b-2 transition whitespace-nowrap ${
            activeTab === 'account'
              ? 'border-sky-600 text-sky-600'
              : 'border-transparent text-gray-600 hover:text-gray-900'
          }`}
        >
          <Users className="w-4 h-4 inline mr-2" />
          Account
        </button>
        <button
          onClick={() => handleTabChange('profile')}
          className={`px-4 py-3 font-medium text-sm border-b-2 transition whitespace-nowrap ${
            activeTab === 'profile'
              ? 'border-sky-600 text-sky-600'
              : 'border-transparent text-gray-600 hover:text-gray-900'
          }`}
        >
          <Store className="w-4 h-4 inline mr-2" />
          Business Profile
        </button>
      </div>

      {/* General Settings */}
      {activeTab === 'general' && (
        <div className="space-y-4">
          <SettingsPanel />
        </div>
      )}

      {/* Manage Data */}
      {activeTab === 'manage' && (
        <div className="space-y-4">
          <ManagementCard
            icon={Package}
            title="Products"
            description={`Currently managing ${store.products.length} products with ${store.products.reduce((s, p) => s + toNumber(p.stock), 0)} total units in stock`}
            actionText="Manage"
            action={() => navigate('/items')}
          />
          <ManagementCard
            icon={Users}
            title="Customers"
            description={`${store.customers.length} customers in database. ${store.customers.filter(c => toNumber(c.balance) > 0).length} have outstanding credits`}
            actionText="Manage"
            action={() => navigate('/parties')}
          />
          <ManagementCard
            icon={IndianRupee}
            title="Transactions"
            description={`Total sales: ${store.sales.length} | Total expenses: ${store.expenses.length}`}
            actionText="View"
            action={() => navigate('/sales')}
          />

          {/* Data Summary */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-blue-900 mb-3">📊 Data Overview</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div>
                <div className="text-gray-600">Products</div>
                <div className="text-lg font-bold text-blue-600">{store.products.length}</div>
              </div>
              <div>
                <div className="text-gray-600">Customers</div>
                <div className="text-lg font-bold text-blue-600">{store.customers.length}</div>
              </div>
              <div>
                <div className="text-gray-600">Sales</div>
                <div className="text-lg font-bold text-blue-600">{store.sales.length}</div>
              </div>
              <div>
                <div className="text-gray-600">Expenses</div>
                <div className="text-lg font-bold text-blue-600">{store.expenses.length}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Account */}
      {activeTab === 'account' && (
        <div className="space-y-4">
          {/* Account Information */}
          <div className="bg-white border rounded-lg p-4">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Account Information</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Email</span>
                <span className="font-medium text-gray-900">{store.currentUser?.email || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Phone</span>
                <span className="font-medium text-gray-900">{store.currentUser?.phone || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Business Name</span>
                <span className="font-medium text-gray-900">{store.currentUser?.businessName || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Account Created</span>
                <span className="font-medium text-gray-900">
                  {store.currentUser?.createdAt ? new Date(store.currentUser.createdAt).toLocaleDateString() : 'N/A'}
                </span>
              </div>
            </div>
          </div>

          {isOwner && (
            <section id="business-logo" className="scroll-mt-24 bg-white border rounded-lg p-4">
              <h3 className="text-sm font-semibold text-gray-900">Business logo</h3>
              <p className="mt-1 mb-4 text-xs text-gray-600">
                Add a logo for your business. It will appear on bills and invoices.
              </p>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full border border-dashed border-gray-300 bg-gray-50">
                  {logoDraft ? (
                    <img src={logoDraft} alt="Business logo preview" className="h-full w-full object-contain p-2" />
                  ) : (
                    <span className="px-2 text-center text-xs text-gray-400">No logo selected</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLogoFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    disabled={logoProcessing || logoSaving}
                    className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    <Upload className="h-4 w-4" />
                    {logoProcessing ? 'Preparing image...' : 'Choose image'}
                  </button>
                  {logoDraft && (
                    <button
                      type="button"
                      onClick={() => {
                        setLogoDraft('')
                        setLogoMessage(null)
                      }}
                      disabled={logoProcessing || logoSaving}
                      className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      <X className="h-4 w-4" />
                      Remove
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveLogo}
                    disabled={!logoChanged || logoProcessing || logoSaving}
                    className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-gray-400"
                  >
                    {logoSaving ? 'Saving...' : 'Save logo'}
                  </button>
                </div>
              </div>
              {logoMessage && (
                <p className={`mt-3 text-sm ${logoMessage.type === 'error' ? 'text-red-700' : 'text-emerald-700'}`} role="status">
                  {logoMessage.text}
                </p>
              )}
              <p className="mt-2 text-xs text-gray-500">PNG, JPEG, or WebP; up to 5 MB. Images are optimized before saving.</p>
            </section>
          )}

          {isOwner && (
            <div className="bg-white border rounded-lg p-4">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Manage Staff / Managers</h3>
              <p className="text-xs text-gray-600 mb-4">
                Create a manager account for your team. Managers can access sales, purchases, inventory, and dashboard workflows, but they cannot modify profile or account settings.
              </p>

              <div className="mb-4">
                <h4 className="text-sm font-semibold text-gray-800 mb-2">Active Managers</h4>
                {managers.length === 0 ? (
                  <div className="text-xs text-gray-500">No managers created yet.</div>
                ) : (
                  <div className="space-y-2">
                    {managers.map(manager => (
                      <div key={manager.id} className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
                        <div>
                          <div className="text-sm font-medium text-gray-900">{manager.fullName}</div>
                          <div className="text-xs text-gray-500">{manager.email || 'No email'} • {manager.businessName || 'Business not set'}</div>
                        </div>
                        <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                          Active
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form onSubmit={handleCreateManager} className="space-y-3">
                <div className="grid md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      value={managerForm.fullName}
                      onChange={event => setManagerForm({ ...managerForm, fullName: event.target.value })}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                      placeholder="Manager Name"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">Email</label>
                    <input
                      type="email"
                      value={managerForm.email}
                      onChange={event => setManagerForm({ ...managerForm, email: event.target.value })}
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                      placeholder="manager@example.com"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Temporary Password</label>
                  <input
                    type="password"
                    value={managerForm.temporaryPassword}
                    onChange={event => setManagerForm({ ...managerForm, temporaryPassword: event.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    placeholder="Create a temporary password"
                  />
                </div>
                {managerFeedback.message && (
                  <div className={`rounded-lg border px-3 py-2 text-sm ${managerFeedback.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
                    {managerFeedback.message}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={isCreatingManager}
                  className="px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 disabled:bg-gray-400 rounded-lg transition"
                >
                  {isCreatingManager ? 'Creating...' : 'Create Manager'}
                </button>
              </form>
            </div>
          )}

          {/* Data Statistics */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-amber-900 mb-3">📊 Your Data</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-xs">
              <div className="bg-white rounded p-2">
                <div className="text-gray-600">Products</div>
                <div className="text-lg font-bold text-amber-600">{userData.products}</div>
              </div>
              <div className="bg-white rounded p-2">
                <div className="text-gray-600">Customers</div>
                <div className="text-lg font-bold text-amber-600">{userData.customers}</div>
              </div>
              <div className="bg-white rounded p-2">
                <div className="text-gray-600">Sales</div>
                <div className="text-lg font-bold text-amber-600">{userData.sales}</div>
              </div>
              <div className="bg-white rounded p-2">
                <div className="text-gray-600">Purchases</div>
                <div className="text-lg font-bold text-amber-600">{userData.purchases}</div>
              </div>
              <div className="bg-white rounded p-2">
                <div className="text-gray-600">Expenses</div>
                <div className="text-lg font-bold text-amber-600">{userData.expenses}</div>
              </div>
              <div className="bg-white rounded p-2">
                <div className="text-gray-600">Businesses</div>
                <div className="text-lg font-bold text-amber-600">{store.businesses.length}</div>
              </div>
            </div>
          </div>

          {/* Delete Account Section */}
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-start gap-3 mb-3">
              <Trash2 className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-red-900">Delete Account</h3>
                <p className="text-xs text-red-700 mt-1">Permanently delete your account and all associated data</p>
              </div>
            </div>

            <div className="bg-white rounded p-3 mb-3 text-xs">
              <p className="text-gray-700 mb-2">
                <strong>⚠️ Warning:</strong> Deleting your account is <strong>permanent</strong> and <strong>cannot be undone</strong>. 
                All your data including {userData.products} products, {userData.customers} customers, 
                {userData.sales} sales, and all other business information will be permanently removed.
              </p>
            </div>

            <button
              onClick={() => setIsDeleteModalOpen(true)}
              className="w-full px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition"
            >
              <Trash2 className="w-4 h-4 inline mr-2" />
              Delete My Account
            </button>
          </div>

          {/* Help Section */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-blue-900 mb-2">💡 Before You Go</h3>
            <ul className="text-xs text-blue-800 space-y-1">
              <li>• Make sure you have backed up any important data</li>
              <li>• This action will log you out immediately</li>
              <li>• You will not be able to recover your account or data</li>
              <li>• Consider contacting support if you need help</li>
            </ul>
          </div>
        </div>
      )}

      {activeTab === 'profile' && <Profile />}

      {/* Help Section */}
      {activeTab !== 'account' && activeTab !== 'profile' && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-amber-900 mb-2">💡 Help & Tips</h3>
          <ul className="text-xs text-amber-800 space-y-1">
            <li>• Use the "Stop Sale on Negative Stock" setting to prevent overselling</li>
            <li>• Enable "Audit Trail" to track all user actions</li>
            <li>• Select a print theme that matches your invoice format</li>
            <li>• Regular backups are recommended for data safety</li>
          </ul>
        </div>
      )}

      <DeleteAccountModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        userData={userData}
      />
    </div>
  )
}


