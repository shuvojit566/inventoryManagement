import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ChevronDown } from 'lucide-react'
import useStore from '../store/useStore'
import AuthBusinessGraphics from '../components/AuthBusinessGraphics'

const businessTypes = [
  'Retail & Supermarkets',
  'Automobile & Spare Parts Dealerships',
  'E-Commerce & D2C Brands',
  'Wholesale & Distribution',
  'Pharmacy & Medical Supplies',
  'Hardware & Construction Materials',
  'Electronics & Mobile Stores',
  'Food, Beverage & Cold Storage',
  'Apparel & Footwear Boutiques',
  'Manufacturing & Assembly Units',
  'Repairing Shops & Service Centers',
]
const customBusinessTypeOption = '__other__'

export default function Register() {
  const store = useStore()
  const navigate = useNavigate()
  const [customBusinessType, setCustomBusinessType] = useState('')
  const [isCustomBusinessType, setIsCustomBusinessType] = useState(false)
  const [form, setForm] = useState({
    fullName: '',
    businessName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    gstNumber: '',
    businessAddress: '',
    businessType: '',
    remember: true,
  })
  const [message, setMessage] = useState(null)

  useEffect(() => {
    if (store.currentUser) {
      navigate('/dashboard', { replace: true })
    }
  }, [store.currentUser, navigate])

  const handleChange = event => {
    const { name, value, type, checked } = event.target
    setForm(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const handleBusinessTypeChange = event => {
    const value = event.target.value
    const customTypeSelected = value === customBusinessType && Boolean(customBusinessType)
      || value === customBusinessTypeOption
    setIsCustomBusinessType(customTypeSelected)
    setForm(prev => ({
      ...prev,
      businessType: value === customBusinessTypeOption ? customBusinessType.trim() : value,
    }))
  }

  const handleCustomBusinessTypeChange = event => {
    const value = event.target.value
    setCustomBusinessType(value)
    setForm(prev => ({ ...prev, businessType: value }))
  }

  const validatePhone = phone => /^\d{10}$/.test(phone.replace(/\D/g, ''))

  const handleSubmit = async event => {
    event.preventDefault()
    setMessage(null)

    if (!form.fullName.trim() || !form.email.trim() || !form.password.trim() || !form.confirmPassword.trim() || !form.phone.trim()) {
      setMessage({ type: 'error', text: 'Please fill in all required fields.' })
      return
    }

    if (!validatePhone(form.phone)) {
      setMessage({ type: 'error', text: 'Phone number must contain exactly 10 digits.' })
      return
    }

    if (form.password !== form.confirmPassword) {
      setMessage({ type: 'error', text: 'Passwords do not match.' })
      return
    }

    try {
      await store.register({
        ...form,
        email: form.email.trim().toLowerCase(),
        phone: form.phone.replace(/\D/g, ''),
        businessType: form.businessType.trim(),
      })
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setMessage({ type: 'error', text: err.message })
    }
  }

  return (
    <div className="business-auth-page min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <AuthBusinessGraphics />
      <div className="auth-content mx-auto max-w-4xl">
        <Link to="/" className="auth-back-link">
          <ArrowLeft size={17} />
          Back to home
        </Link>
        <div className="business-auth-card rounded-3xl bg-white px-8 py-10 shadow-lg ring-1 ring-slate-200">
          <div className="mb-8 text-center">
            <p className="text-sm font-semibold uppercase tracking-[0.3em] text-sky-600">Create your business account</p>
            <h1 className="mt-3 text-3xl font-bold text-slate-900">Register for EasyInventory</h1>
            <p className="mt-3 text-sm text-slate-500">Create an account and keep your inventory, invoices, and reports safe and isolated.</p>
          </div>

          {message && (
            <div className={`mb-4 rounded-xl border p-4 text-sm ${message.type === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
              {message.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4">
              <label className="block text-sm font-medium text-slate-700">Full Name *</label>
              <input
                name="fullName"
                value={form.fullName}
                onChange={handleChange}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
              />
            </div>
            <div className="space-y-4">
              <label className="block text-sm font-medium text-slate-700">Business Name *</label>
              <input
                name="businessName"
                value={form.businessName}
                onChange={handleChange}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
              />
            </div>
            <div className="space-y-4">
              <label className="block text-sm font-medium text-slate-700">Email Address *</label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
              />
            </div>
            <div className="space-y-4">
              <label className="block text-sm font-medium text-slate-700">Mobile Number *</label>
              <input
                name="phone"
                value={form.phone}
                onChange={handleChange}
                placeholder="10 digits"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
              />
            </div>
            <div className="space-y-4">
              <label className="block text-sm font-medium text-slate-700">Password *</label>
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
              />
            </div>
            <div className="space-y-4">
              <label className="block text-sm font-medium text-slate-700">Confirm Password *</label>
              <input
                type="password"
                name="confirmPassword"
                value={form.confirmPassword}
                onChange={handleChange}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
              />
            </div>
            <div className="space-y-4 lg:col-span-2">
              <label className="block text-sm font-medium text-slate-700">GST Number</label>
              <input
                name="gstNumber"
                value={form.gstNumber}
                onChange={handleChange}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
              />
            </div>
            <div className="space-y-4 lg:col-span-2">
              <label className="block text-sm font-medium text-slate-700">Business Address</label>
              <textarea
                name="businessAddress"
                value={form.businessAddress}
                onChange={handleChange}
                rows={3}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
              />
            </div>
            <div className="space-y-4 lg:col-span-2">
              <label htmlFor="businessType" className="block text-sm font-medium text-slate-700">Business Type</label>
              <div className="relative">
                <select
                  id="businessType"
                  name="businessType"
                  value={isCustomBusinessType
                    ? (customBusinessType || customBusinessTypeOption)
                    : form.businessType}
                  onChange={handleBusinessTypeChange}
                  className={`w-full appearance-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 pr-10 text-sm outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 ${form.businessType ? 'text-slate-900' : 'text-slate-400'}`}
                >
                  <option value="">Select a business type (optional)</option>
                  {businessTypes.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                  {customBusinessType && !businessTypes.includes(customBusinessType) ? (
                    <option value={customBusinessType}>{customBusinessType}</option>
                  ) : null}
                  <option value={customBusinessTypeOption}>Other / Custom</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
              {isCustomBusinessType ? (
                <input
                  id="customBusinessType"
                  name="customBusinessType"
                  type="text"
                  value={customBusinessType}
                  onChange={handleCustomBusinessTypeChange}
                  placeholder="Enter your business type"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500"
                />
              ) : null}
            </div>
            <div className="space-y-4 lg:col-span-2">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  name="remember"
                  checked={form.remember}
                  onChange={handleChange}
                  className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                Keep me signed in
              </label>
            </div>
            <div className="lg:col-span-2">
              <button
                type="submit"
                disabled={store.authLoading}
                className="w-full rounded-2xl bg-sky-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-slate-400"
              >
                {store.authLoading ? 'Creating account...' : 'Create account'}
              </button>
            </div>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-sky-600 hover:text-sky-700">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
