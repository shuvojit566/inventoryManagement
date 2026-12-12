import React, { useState, useEffect, useRef } from 'react'
import useStore from '../store/useStore'
import { Check, AlertCircle, ChevronDown, Printer, Search } from 'lucide-react'

export default function SettingsPanel() {
  const { settings, updateSettings } = useStore()
  const products = useStore(state => state.products)
  const [localSettings, setLocalSettings] = useState(settings)
  const [isDirty, setIsDirty] = useState(false)
  const [message, setMessage] = useState(null)
  const [saving, setSaving] = useState(false)
  const [productSearchQuery, setProductSearchQuery] = useState('')
  const [selectedProductId, setSelectedProductId] = useState('')
  const [isProductDropdownOpen, setIsProductDropdownOpen] = useState(false)
  const [isPrintThemeDropdownOpen, setIsPrintThemeDropdownOpen] = useState(false)
  const productDropdownRef = useRef(null)
  const printThemeDropdownRef = useRef(null)

  const normalizedProductSearch = productSearchQuery.trim().toLowerCase()
  const filteredProducts = normalizedProductSearch
    ? products.filter(product => (product.name || '').toLowerCase().includes(normalizedProductSearch))
    : products
  const selectedProduct = products.find(product => String(product.id) === selectedProductId)

  useEffect(() => {
    setLocalSettings(settings)
    setIsDirty(false)
  }, [settings])

  useEffect(() => {
    if (!isProductDropdownOpen) return undefined

    const handlePointerDown = event => {
      if (!productDropdownRef.current?.contains(event.target)) setIsProductDropdownOpen(false)
    }
    const handleKeyDown = event => {
      if (event.key === 'Escape') setIsProductDropdownOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isProductDropdownOpen])

  useEffect(() => {
    if (!isPrintThemeDropdownOpen) return undefined

    const handlePointerDown = event => {
      if (!printThemeDropdownRef.current?.contains(event.target)) setIsPrintThemeDropdownOpen(false)
    }
    const handleKeyDown = event => {
      if (event.key === 'Escape') setIsPrintThemeDropdownOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isPrintThemeDropdownOpen])

  const handleSettingChange = (key, value) => {
    setLocalSettings(prev => ({
      ...prev,
      [key]: value,
    }))
    setIsDirty(true)
    setMessage(null)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await updateSettings(localSettings)
      setMessage({ type: 'success', text: 'Settings saved successfully!' })
      setIsDirty(false)
      setTimeout(() => setMessage(null), 3000)
    } catch (err) {
      setMessage({ type: 'error', text: `Failed to save: ${err.message}` })
    } finally {
      setSaving(false)
    }
  }

  const handleReset = () => {
    setLocalSettings(settings)
    setIsDirty(false)
    setMessage(null)
  }

  const handleProductThresholdChange = (productId, value) => {
    const thresholds = { ...(localSettings.lowStockThresholds || {}) }
    if (value === '') {
      delete thresholds[String(productId)]
    } else {
      thresholds[String(productId)] = Number(value)
    }
    handleSettingChange('lowStockThresholds', thresholds)
  }

  const handleProductSelection = productId => {
    setSelectedProductId(productId)
    if (!productId) return

    const productKey = String(productId)
    if (localSettings.lowStockThresholds?.[productKey] === undefined) {
      handleSettingChange('lowStockThresholds', {
        ...(localSettings.lowStockThresholds || {}),
        [productKey]: Number(localSettings.lowStockDefaultThreshold ?? 10),
      })
    }
  }

  const SettingToggle = ({ label, description, setting, onChange }) => (
    <div className="flex items-start justify-between py-3 border-b hover:bg-gray-50 px-2 rounded transition">
      <div>
        <p className="text-sm font-medium text-gray-700">{label}</p>
        {description && <p className="text-xs text-gray-500 mt-0.5">{description}</p>}
      </div>
      <input
        type="checkbox"
        checked={setting}
        onChange={e => onChange(e.target.checked)}
        className="w-5 h-5 accent-sky-600 cursor-pointer flex-shrink-0"
      />
    </div>
  )

  return (
    <div className="bg-white border rounded-lg">
      {/* Alert Messages */}
      {message && (
        <div
          className={`px-4 py-3 flex items-start gap-3 border-b ${
            message.type === 'error' ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'
          }`}
        >
          {message.type === 'error' ? (
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          ) : (
            <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
          )}
          <p className={`text-sm ${message.type === 'error' ? 'text-red-800' : 'text-green-800'}`}>
            {message.text}
          </p>
        </div>
      )}

      <div className="p-6 space-y-6">
        {/* General Settings Section */}
        <div>
          <h3 className="text-sm font-bold text-gray-900 mb-4 uppercase tracking-wide">
            General Settings
          </h3>
          <div className="space-y-1">
            <SettingToggle
              label="Require GSTIN Number"
              description="Force users to enter GSTIN for businesses"
              setting={localSettings.requireGSTIN}
              onChange={val => handleSettingChange('requireGSTIN', val)}
            />
            <SettingToggle
              label="Stop Sale on Negative Stock"
              description="Prevent sales if product stock goes negative"
              setting={localSettings.stopOnNegativeStock}
              onChange={val => handleSettingChange('stopOnNegativeStock', val)}
            />
            <SettingToggle
              label="Enable Passcode Lock"
              description="Require passcode to access application"
              setting={localSettings.passcodeLock}
              onChange={val => handleSettingChange('passcodeLock', val)}
            />
            <SettingToggle
              label="Enable Audit Trail"
              description="Log all user actions for audit purposes"
              setting={localSettings.auditTrail}
              onChange={val => handleSettingChange('auditTrail', val)}
            />
          </div>
        </div>

        <section className="rounded-lg border border-red-100 bg-red-50/50 p-4">
          <h3 className="text-sm font-bold uppercase tracking-wide text-red-900">Low-stock alerts</h3>
          <p className="mt-1 text-xs text-gray-600">
            Receive in-app alerts with the product name and quantity left. They repeat at the chosen interval until stock rises above its threshold; overdue alerts appear when you next open the workspace.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-gray-700">
              Default low-stock quantity
              <input
                type="number"
                min="0"
                step="1"
                value={localSettings.lowStockDefaultThreshold ?? 10}
                onChange={event => handleSettingChange('lowStockDefaultThreshold', Math.max(0, Number(event.target.value)))}
                className="mt-1 w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-100"
              />
              <span className="mt-1 block text-xs font-normal text-gray-500">Used for products without a custom quantity.</span>
            </label>
            <label className="block text-sm font-medium text-gray-700">
              Remind again after (hours)
              <input
                type="number"
                min="1"
                step="1"
                value={localSettings.lowStockReminderIntervalHours ?? 24}
                onChange={event => handleSettingChange('lowStockReminderIntervalHours', Math.max(1, Number(event.target.value)))}
                className="mt-1 w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-100"
              />
              <span className="mt-1 block text-xs font-normal text-gray-500">The alert starts again after this interval if stock is still low.</span>
            </label>
          </div>

          <div className="mt-5">
            <h4 className="text-sm font-semibold text-gray-800">Product-specific quantities</h4>
            <p className="mt-1 text-xs text-gray-500">Search and select one product to set its low-stock quantity. New selections use the default quantity above (10 unless changed).</p>
            {products.length === 0 ? (
              <p className="mt-3 rounded border border-dashed border-gray-300 bg-white p-3 text-sm text-gray-500">
                Add products to set individual low-stock quantities.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                <label className="relative block">
                  <span className="sr-only">Search products by name</span>
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="search"
                    value={productSearchQuery}
                    onChange={event => {
                      setProductSearchQuery(event.target.value)
                      setIsProductDropdownOpen(true)
                    }}
                    placeholder="Search products..."
                    className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100"
                  />
                </label>
                <div>
                  <span className="block text-sm font-medium text-gray-700">Select product</span>
                  <div className="relative mt-1" ref={productDropdownRef}>
                    <button
                      type="button"
                      role="combobox"
                      aria-label="Select product"
                      aria-haspopup="listbox"
                      aria-expanded={isProductDropdownOpen}
                      aria-controls="low-stock-product-options"
                      onClick={() => setIsProductDropdownOpen(open => !open)}
                      onKeyDown={event => {
                        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                          event.preventDefault()
                          setIsProductDropdownOpen(true)
                        }
                      }}
                      className={`flex min-h-10 w-full items-center justify-between gap-3 rounded-lg border bg-white px-3 py-2 text-left text-sm transition focus:outline-none focus:ring-2 focus:ring-sky-100 ${
                        isProductDropdownOpen
                          ? 'border-sky-400 text-sky-800 shadow-sm'
                          : 'border-gray-300 text-gray-700 hover:border-sky-300'
                      }`}
                    >
                      <span className={selectedProduct ? 'truncate font-medium' : 'text-gray-500'}>
                        {selectedProduct?.name || 'Choose a product'}
                      </span>
                      <ChevronDown className={`h-4 w-4 text-gray-500 transition-transform ${isProductDropdownOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>
                    {isProductDropdownOpen && (
                      <div
                        id="low-stock-product-options"
                        role="listbox"
                        aria-label="Products"
                        className="absolute left-0 right-0 z-[80] mt-1 max-h-64 overflow-y-auto rounded-xl border border-sky-100 bg-white p-1 shadow-xl shadow-slate-900/10"
                      >
                        <button
                          type="button"
                          role="option"
                          aria-selected={!selectedProductId}
                          onClick={() => {
                            handleProductSelection('')
                            setIsProductDropdownOpen(false)
                          }}
                          className={`w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                            !selectedProductId
                              ? 'bg-sky-600 font-semibold text-white'
                              : 'text-gray-600 hover:bg-sky-50 hover:text-sky-800'
                          }`}
                        >
                          Choose a product
                        </button>
                        {filteredProducts.length > 0 ? filteredProducts.map(product => {
                          const isSelected = String(product.id) === selectedProductId
                          return (
                            <button
                              key={product.id}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              onClick={() => {
                                handleProductSelection(String(product.id))
                                setIsProductDropdownOpen(false)
                              }}
                              className={`w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                                isSelected
                                  ? 'bg-sky-600 font-semibold text-white'
                                  : 'text-gray-700 hover:bg-sky-50 hover:text-sky-800'
                              }`}
                            >
                              {product.name}
                            </button>
                          )
                        }) : (
                          <p className="px-3 py-3 text-center text-sm text-gray-500">No products match that search.</p>
                        )}
                      </div>
                    )}
                  </div>
                  <span className="mt-1 block text-xs font-normal text-gray-500" aria-live="polite">
                    {filteredProducts.length > 0
                      ? `${filteredProducts.length} of ${products.length} products match your search.`
                      : 'No products match that search.'}
                  </span>
                </div>
                {selectedProduct && (
                  <div className="grid grid-cols-[minmax(0,1fr)_8rem] items-center gap-3 rounded-lg border border-gray-200 bg-white p-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-gray-800" title={selectedProduct.name}>{selectedProduct.name}</p>
                      <p className="mt-0.5 text-xs text-gray-500">Current stock: {selectedProduct.stock}</p>
                    </div>
                    <label className="text-xs font-medium text-gray-600">
                      Alert quantity
                      <input
                        type="number"
                        min="0"
                        step="1"
                        aria-label={`Low-stock quantity for ${selectedProduct.name}`}
                        value={localSettings.lowStockThresholds?.[selectedProductId] ?? localSettings.lowStockDefaultThreshold ?? 10}
                        onChange={event => handleProductThresholdChange(selectedProduct.id, event.target.value)}
                        className="w-full rounded border border-gray-300 px-2 py-1.5 text-right text-sm focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-100"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Print Settings Section */}
        <section className="rounded-xl border border-sky-100 bg-gradient-to-br from-sky-50/70 to-white p-4">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
              <Printer className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wide text-gray-900">Print & display settings</h3>
              <p className="mt-0.5 text-xs text-gray-500">Choose how your invoices look when printed.</p>
            </div>
          </div>
          <div className="rounded-lg border border-sky-100 bg-white p-3 shadow-sm">
            <span className="mb-1.5 block text-sm font-medium text-gray-700">Print theme</span>
            <div className="relative" ref={printThemeDropdownRef}>
              <button
                type="button"
                role="combobox"
                aria-label="Print theme"
                aria-haspopup="listbox"
                aria-expanded={isPrintThemeDropdownOpen}
                aria-controls="print-theme-options"
                onClick={() => setIsPrintThemeDropdownOpen(open => !open)}
                onKeyDown={event => {
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault()
                    setIsPrintThemeDropdownOpen(true)
                  }
                }}
                className={`flex min-h-10 w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm transition focus:outline-none focus:ring-2 focus:ring-sky-100 ${
                  isPrintThemeDropdownOpen
                    ? 'border-sky-400 bg-sky-50/50 text-sky-800 shadow-sm'
                    : 'border-gray-300 bg-white text-gray-700 hover:border-sky-300'
                }`}
              >
                <span className="font-medium">{localSettings.printTheme}</span>
                <ChevronDown className={`h-4 w-4 text-gray-500 transition-transform ${isPrintThemeDropdownOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
              {isPrintThemeDropdownOpen && (
                <div
                  id="print-theme-options"
                  role="listbox"
                  aria-label="Print themes"
                  className="absolute left-0 right-0 z-[80] mt-1 max-h-64 overflow-y-auto rounded-xl border border-sky-100 bg-white p-1 shadow-xl shadow-slate-900/10"
                >
                  {[
                    { value: 'GST Theme 1', label: 'GST Theme 1' },
                    { value: 'GST Theme 2', label: 'GST Theme 2' },
                    { value: 'Minimal', label: 'Minimal' },
                    { value: 'Landscape', label: 'Landscape' },
                  ].map(option => {
                    const isSelected = option.value === localSettings.printTheme
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          handleSettingChange('printTheme', option.value)
                          setIsPrintThemeDropdownOpen(false)
                        }}
                        className={`w-full rounded-lg px-3 py-2.5 text-left text-sm transition ${
                          isSelected
                            ? 'bg-sky-600 font-semibold text-white'
                            : 'text-gray-700 hover:bg-sky-50 hover:text-sky-800'
                        }`}
                      >
                        {option.label}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
            <p className="mt-2 text-xs text-gray-500">Your choice applies to invoice printing.</p>
          </div>
        </section>

        {/* Action Buttons */}
        <div className="flex gap-3 pt-4 border-t">
          <button
            onClick={handleSave}
            disabled={!isDirty || saving}
            className="flex-1 px-4 py-2 bg-sky-600 hover:bg-sky-700 disabled:bg-gray-400 text-white rounded font-medium transition"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
          <button
            onClick={handleReset}
            disabled={!isDirty}
            className="flex-1 px-4 py-2 border border-gray-300 hover:bg-gray-50 disabled:opacity-50 text-gray-700 rounded font-medium transition"
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  )
}

