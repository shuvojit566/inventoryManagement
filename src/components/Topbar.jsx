import React, { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Plus, Search, Clock, X, Package, Users, FileText, ShoppingCart, Receipt, LogOut, Menu } from 'lucide-react'
import useStore from '../store/useStore'
import { toNumber } from '../utils/math'
import Logo from './Logo'

const includesQuery = (values, query) =>
  values
    .filter(value => value !== undefined && value !== null)
    .some(value => String(value).toLowerCase().includes(query))

export default function Topbar({ onOpenMenu }) {
  const store = useStore()
  const currentUser = store.currentUser
  const location = useLocation()
  const accountName = currentUser?.role === 'MANAGER' && currentUser?.businessName && currentUser?.fullName
    ? `${currentUser.businessName} • ${currentUser.fullName}`
    : currentUser?.businessName || currentUser?.fullName || 'My Account'
  const now = new Date()
  const [query, setQuery] = useState('')
  const [isFocused, setIsFocused] = useState(false)
  const trimmedQuery = query.trim().toLowerCase()

  useEffect(() => {
    setIsFocused(false)
  }, [location.pathname])

  const searchResults = useMemo(() => {
    if (!trimmedQuery) return []

    const productResults = store.products
      .filter(product =>
        includesQuery(
          [product.id, product.name, product.hsn, product.price, product.stock, `stock ${product.stock}`],
          trimmedQuery
        )
      )
      .map(product => ({
        id: `product-${product.id}`,
        type: 'Product',
        icon: Package,
        to: '/items',
        title: product.name || 'Unnamed product',
        subtitle: `HSN ${product.hsn || '-'} | Stock ${toNumber(product.stock)} | Rs. ${toNumber(product.price).toFixed(2)}`,
        badgeClass: 'bg-emerald-100 text-emerald-700',
      }))

    const customerResults = store.customers
      .filter(customer =>
        includesQuery(
          [customer.id, customer.name, customer.phone, customer.balance, `balance ${customer.balance}`],
          trimmedQuery
        )
      )
      .map(customer => ({
        id: `customer-${customer.id}`,
        type: 'Party',
        icon: Users,
        to: '/parties',
        title: customer.name || 'Unnamed party',
        subtitle: `${customer.phone || 'No phone'} | Balance Rs. ${toNumber(customer.balance).toFixed(2)}`,
        badgeClass: 'bg-sky-100 text-sky-700',
      }))

    const saleResults = store.sales
      .filter(sale => {
        const customer = store.getCustomer(sale.customerId)
        const itemNames = sale.items?.map(item => store.getProduct(item.productId)?.name || item.productId) || []
        return includesQuery(
          [
            sale.id,
            `INV-${sale.id}`,
            sale.date,
            sale.paymentMode,
            sale.total,
            customer?.name,
            customer?.phone,
            ...itemNames,
          ],
          trimmedQuery
        )
      })
      .map(sale => ({
        id: `sale-${sale.id}`,
        type: 'Sale',
        icon: FileText,
        to: '/reports',
        title: `Sale INV-${sale.id}`,
        subtitle: `${store.getCustomer(sale.customerId)?.name || 'Unknown'} | Rs. ${toNumber(sale.total).toFixed(2)} | ${sale.paymentMode || 'cash'}`,
        badgeClass: 'bg-green-100 text-green-700',
      }))

    const purchaseResults = store.purchases
      .filter(purchase => {
        const supplier = store.getCustomer(purchase.supplierId)
        const itemNames = purchase.items?.map(item => store.getProduct(item.productId)?.name || item.productId) || []
        return includesQuery(
          [
            purchase.id,
            `PUR-${purchase.id}`,
            purchase.date,
            purchase.paymentMode,
            purchase.total,
            supplier?.name,
            supplier?.phone,
            ...itemNames,
          ],
          trimmedQuery
        )
      })
      .map(purchase => ({
        id: `purchase-${purchase.id}`,
        type: 'Purchase',
        icon: ShoppingCart,
        to: '/reports',
        title: `Purchase PUR-${purchase.id}`,
        subtitle: `${store.getCustomer(purchase.supplierId)?.name || 'Supplier'} | Rs. ${toNumber(purchase.total).toFixed(2)} | ${purchase.paymentMode || 'cash'}`,
        badgeClass: 'bg-blue-100 text-blue-700',
      }))

    const expenseResults = store.expenses
      .filter(expense =>
        includesQuery(
          [expense.id, expense.description, expense.category, expense.amount, expense.date],
          trimmedQuery
        )
      )
      .map(expense => ({
        id: `expense-${expense.id}`,
        type: 'Expense',
        icon: Receipt,
        to: '/reports',
        title: expense.description || 'Expense',
        subtitle: `${expense.category || 'General'} | Rs. ${toNumber(expense.amount).toFixed(2)}`,
        badgeClass: 'bg-red-100 text-red-700',
      }))

    return [
      ...productResults,
      ...customerResults,
      ...saleResults,
      ...purchaseResults,
      ...expenseResults,
    ].slice(0, 12)
  }, [trimmedQuery, store.products, store.customers, store.sales, store.purchases, store.expenses])

  const showResults = isFocused && trimmedQuery.length > 0

  return (
    <header className="workspace-topbar sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b bg-white p-3 sm:p-4">
      <button type="button" onClick={onOpenMenu} className="rounded-lg border border-slate-200 p-2 text-slate-700 lg:hidden" aria-label="Open navigation"><Menu className="h-5 w-5" /></button>
      <Link
        to="/dashboard"
        aria-label="EasyInventory home"
        className="flex items-center gap-1.5 text-slate-800 lg:hidden"
      >
        <Logo size={30} />
      </Link>

      <div className="order-3 flex w-full gap-2 lg:order-none lg:w-auto lg:gap-3">
        <Link
          to="/sale/new"
          className="workspace-topbar-primary flex flex-1 items-center justify-center gap-2 px-3 py-2 bg-sky-600 text-white rounded-lg hover:bg-sky-700 font-medium text-sm transition lg:flex-none lg:px-4"
        >
          <Plus className="w-4 h-4" />
          New Sale
        </Link>
        <Link
          to="/items"
          className="workspace-topbar-secondary flex flex-1 items-center justify-center gap-2 px-3 py-2 rounded-lg font-medium text-sm transition lg:flex-none lg:px-4"
        >
          <Plus className="w-4 h-4" />
          Manage Items
        </Link>
      </div>

      <div className="relative min-w-0 flex-1 lg:mx-0 lg:w-auto lg:max-w-2xl">
        <div className="workspace-search flex items-center gap-2 px-3 py-2 border rounded-lg bg-gray-50 focus-within:bg-white focus-within:ring-2 focus-within:ring-sky-500">
          <Search className="w-4 h-4 text-gray-500 flex-shrink-0" />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            onFocus={() => setIsFocused(true)}
            placeholder="Search products, parties, sales, purchases..."
            className="workspace-search-input w-full bg-transparent text-sm outline-none placeholder:text-gray-400"
          />
          {query && (
            <button
              type="button"
              onMouseDown={e => e.preventDefault()}
              onClick={() => setQuery('')}
              className="text-gray-400 hover:text-gray-700"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {showResults && (
          <div
            className="workspace-search-results absolute left-0 right-0 mt-2 bg-white border rounded-lg shadow-lg overflow-hidden z-20"
            onMouseDown={e => e.preventDefault()}
          >
            <div className="max-h-96 overflow-y-auto">
              {searchResults.length === 0 ? (
                <div className="px-4 py-6 text-center text-sm text-gray-500">
                  No matching records found
                </div>
              ) : (
                searchResults.map(result => {
                  const Icon = result.icon
                  return (
                    <Link
                      key={result.id}
                      to={result.to}
                      onClick={() => {
                        setQuery('')
                        setIsFocused(false)
                      }}
                      className="flex items-start gap-3 px-4 py-3 border-b last:border-b-0 hover:bg-slate-50 transition"
                    >
                      <Icon className="w-4 h-4 text-gray-500 flex-shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-sm text-gray-900 truncate">{result.title}</p>
                          <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${result.badgeClass}`}>
                            {result.type}
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 truncate mt-0.5">{result.subtitle}</p>
                      </div>
                    </Link>
                  )
                })
              )}
            </div>
            {searchResults.length > 0 && (
              <div className="px-4 py-2 bg-gray-50 text-xs text-gray-500 border-t">
                Showing {searchResults.length} result{searchResults.length === 1 ? '' : 's'}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="ml-auto flex min-w-0 flex-shrink-0 items-center gap-2 text-sm text-gray-600 sm:gap-3 lg:gap-4">
        <div className="hidden items-center gap-2 rounded-lg bg-gray-50 px-3 py-2 md:flex">
          <Clock className="w-4 h-4 text-gray-500" />
          <span>{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
        {currentUser?.logoUrl && (
          <Link
            to="/settings?tab=account#business-logo"
            aria-label="Manage business logo"
            data-tooltip="Manage business logo"
            className="workspace-business-logo-link shrink-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            <img
              src={currentUser.logoUrl}
              alt={`${currentUser.businessName || 'Business'} logo`}
              className="h-7 w-10 rounded-full border border-slate-200 bg-white object-contain p-0.5"
            />
          </Link>
        )}
        <div className="min-w-0 max-w-[100px] text-right sm:max-w-[170px] xl:max-w-none xl:text-left">
          <span className="hidden text-gray-500 xl:inline">Account:</span>
          <span title={accountName} className="ml-1 block truncate text-[10px] font-semibold text-gray-900 sm:text-xs xl:inline">
            {accountName}
          </span>
        </div>
        <div className="hidden h-2 w-2 rounded-full bg-green-500 sm:block"></div>
        <span className="hidden text-xs font-medium text-green-600 sm:block">Connected</span>
        <span className="workspace-status-histogram hidden sm:inline-flex" aria-hidden="true">
          {[10, 17, 12, 21, 14, 18, 9].map((height, index) => (
            <span
              key={index}
              style={{ '--bar-height': `${height}px`, '--bar-delay': `${index * 110}ms` }}
            />
          ))}
        </span>
        <button
          type="button"
          onClick={() => store.logout()}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-700 hover:bg-slate-50"
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  )
}
