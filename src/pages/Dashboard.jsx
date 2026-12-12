import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Box,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  IndianRupee,
  Package,
  PieChart,
  Plus,
  Receipt,
  ShoppingCart,
  Users,
} from 'lucide-react'
import useStore from '../store/useStore'
import { toNumber } from '../utils/math'
import { getTodayDateStr } from '../utils/api'

const formatMoney = value => `₹${toNumber(value).toLocaleString('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})}`

const getRevenueForSales = sales => sales.reduce((sum, sale) => {
  const itemsTotal = Array.isArray(sale.items)
    ? sale.items.reduce((total, item) => total + toNumber(item.amount), 0)
    : 0
  const additionalCharges = [
    sale.mechanicCharge,
    sale.labourCharge,
    sale.installationCharge,
    sale.serviceCharge,
    sale.otherCharges,
  ].reduce((total, charge) => total + toNumber(charge), 0)
  const customCharges = Array.isArray(sale.customCharges)
    ? sale.customCharges.reduce((total, charge) => total + toNumber(charge.amount), 0)
    : 0

  return sum + itemsTotal + additionalCharges + customCharges
}, 0)

const formatDate = date => new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const shiftDate = (date, offset) => {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + offset)).toISOString().slice(0, 10)
}

const productChartColors = ['#0f766e', '#21877c', '#32988c', '#49a89e', '#65b7ac', '#83c5bb', '#a2d2c8', '#c4e1d7', '#d99b35']

const getColoredChartSlices = slices => slices
  .filter(slice => slice.value > 0)
  .sort((a, b) => b.value - a.value)
  .map((slice, index) => ({
    ...slice,
    color: productChartColors[index % productChartColors.length],
  }))

function DashboardPieChart({
  slices,
  total,
  periodHeading,
  totalLabel,
  emptyLabel,
  quantityLabel,
  detailLabel,
}) {
  const [activeSlice, setActiveSlice] = useState(null)
  const radius = 65
  const circumference = 2 * Math.PI * radius
  let offset = 0

  if (total <= 0) {
    return (
      <div className="dashboard-chart-empty">
        <PieChart size={23} />
        <strong>No {emptyLabel} in this period</strong>
        <span>Choose another date or chart view to see a breakdown.</span>
      </div>
    )
  }

  return (
    <>
      <div className="dashboard-pie-chart-area">
        <svg
          className="dashboard-pie-svg"
          viewBox="0 0 220 220"
          role="img"
          aria-label={`Product sales breakdown ${periodHeading.toLowerCase()}`}
        >
          <circle className="dashboard-pie-track" cx="110" cy="110" r={radius} />
          <g transform="rotate(-90 110 110)">
            {slices.filter(slice => slice.value > 0).map((slice, index) => {
              const length = (slice.value / total) * circumference
              const sliceOffset = offset
              offset += length
              return (
                <circle
                  className={`dashboard-pie-slice${activeSlice?.key === slice.key ? ' is-active' : ''}`}
                  key={slice.key}
                  cx="110"
                  cy="110"
                  r={radius}
                  fill="none"
                  stroke={slice.color}
                  strokeWidth="25"
                  strokeDasharray={`${length} ${circumference - length}`}
                  strokeDashoffset={-sliceOffset}
                  style={{ '--dashboard-pie-delay': `${index * 120}ms` }}
                  onMouseEnter={() => setActiveSlice(slice)}
                  onMouseLeave={() => setActiveSlice(null)}
                />
              )
            })}
          </g>
          <text x="110" y="104" textAnchor="middle" className="dashboard-pie-total-label">{totalLabel}</text>
          <text x="110" y="127" textAnchor="middle" className="dashboard-pie-total">{formatMoney(total)}</text>
        </svg>
        {activeSlice ? (
          <div className="dashboard-pie-tooltip" role="tooltip">
            <span className="dashboard-chart-legend-dot" style={{ backgroundColor: activeSlice.color }} />
            <strong>{activeSlice.label}</strong>
            <span>{formatMoney(activeSlice.value)}</span>
            {quantityLabel ? (
              <span>{toNumber(activeSlice.quantity).toLocaleString('en-IN')} {quantityLabel}</span>
            ) : null}
            {detailLabel && activeSlice.count ? (
              <span>{activeSlice.count} {detailLabel}</span>
            ) : null}
            <small>{((activeSlice.value / total) * 100).toFixed(1)}%</small>
          </div>
        ) : null}
      </div>
      <div className="dashboard-chart-legend">
        {slices.map(slice => (
          <div className="dashboard-chart-legend-item" key={slice.key}>
            <span className="dashboard-chart-legend-dot" style={{ backgroundColor: slice.color }} />
            <span>{slice.label}</span>
            <strong>{formatMoney(slice.value)}</strong>
            {quantityLabel ? (
              <small>{toNumber(slice.quantity).toLocaleString('en-IN')} {quantityLabel}</small>
            ) : detailLabel && slice.count ? (
              <small>{slice.count} {detailLabel}</small>
            ) : (
              <small aria-hidden="true" />
            )}
            <small>{((slice.value / total) * 100).toFixed(1)}%</small>
          </div>
        ))}
      </div>
    </>
  )
}

export default function Dashboard() {
  const store = useStore()
  const today = getTodayDateStr()
  const [selectedDate, setSelectedDate] = useState(today)
  const [showAllDates, setShowAllDates] = useState(false)
  const [selectedChartView, setSelectedChartView] = useState('product')
  const salesForPeriod = showAllDates
    ? store.sales
    : store.sales.filter(sale => String(sale.date || '').slice(0, 10) === selectedDate)
  const purchasesForPeriod = showAllDates
    ? store.purchases
    : store.purchases.filter(purchase => String(purchase.date || '').slice(0, 10) === selectedDate)
  const expensesForPeriod = showAllDates
    ? store.expenses
    : store.expenses.filter(expense => String(expense.date || '').slice(0, 10) === selectedDate)
  const salesTotal = salesForPeriod.reduce((sum, sale) => sum + toNumber(sale.total), 0)
  const purchasesTotal = purchasesForPeriod.reduce((sum, purchase) => sum + toNumber(purchase.total), 0)
  const expensesTotal = expensesForPeriod.reduce((sum, expense) => sum + toNumber(expense.amount), 0)
  const totalRevenue = getRevenueForSales(salesForPeriod)
  const periodIsToday = selectedDate === today
  const selectedDateLabel = formatDate(selectedDate)
  const periodLabel = showAllDates
    ? 'across all recorded dates'
    : periodIsToday ? 'today' : `on ${selectedDateLabel}`
  const periodHeading = showAllDates
    ? 'ALL DATES'
    : periodIsToday ? 'TODAY' : selectedDateLabel.toUpperCase()
  const productSalesById = new Map()
  salesForPeriod.forEach(sale => {
    const items = Array.isArray(sale.items) ? sale.items : []
    items.forEach(item => {
      const product = item.productId != null ? store.getProduct(item.productId) : null
      const label = product?.name || item.productName || item.name || 'Unnamed product'
      const key = item.productId != null && String(item.productId) !== ''
        ? String(item.productId)
        : label
      const quantity = toNumber(item.qty)
      const amount = item.amount == null
        ? quantity * toNumber(item.price)
        : toNumber(item.amount)
      const current = productSalesById.get(key) || { label, value: 0, quantity: 0 }
      productSalesById.set(key, {
        ...current,
        value: current.value + amount,
        quantity: current.quantity + quantity,
      })
    })
  })
  const productSalesSlices = getColoredChartSlices(Array.from(productSalesById.entries())
    .map(([key, slice]) => ({
      key,
      ...slice,
    })))
  const productSalesTotal = productSalesSlices.reduce((sum, slice) => sum + slice.value, 0)
  const salesSlices = getColoredChartSlices(salesForPeriod.map((sale, index) => ({
    key: `sale-${sale.id || index}`,
    label: `Sale #${sale.id || index + 1}`,
    value: toNumber(sale.total),
  })))
  const purchaseSlices = getColoredChartSlices(purchasesForPeriod.map((purchase, index) => ({
    key: `purchase-${purchase.id || index}`,
    label: `Purchase #${purchase.id || index + 1}`,
    value: toNumber(purchase.total),
  })))
  const getCustomerSlices = (transactions, partyIdKey, label, detailLabel) => {
    const groups = new Map()
    transactions.forEach(transaction => {
      const partyId = transaction[partyIdKey]
      const key = partyId == null ? 'unknown' : String(partyId)
      const party = partyId == null ? null : store.getCustomer(partyId)
      const current = groups.get(key) || {
        key: `${label.toLowerCase().replace(/\s/g, '-')}-${key}`,
        label: party?.name || `Unknown ${label.toLowerCase()}`,
        value: 0,
        count: 0,
      }
      groups.set(key, {
        ...current,
        value: current.value + toNumber(transaction.total),
        count: current.count + 1,
        detailLabel,
      })
    })
    return getColoredChartSlices(Array.from(groups.values()))
  }
  const salesCustomerSlices = getCustomerSlices(salesForPeriod, 'customerId', 'customer', 'sales')
  const purchaseCustomerSlices = getCustomerSlices(purchasesForPeriod, 'supplierId', 'supplier', 'purchases')
  const chartViews = {
    product: {
      slices: productSalesSlices,
      total: productSalesTotal,
      title: 'Product',
      description: `Sales value by product ${periodLabel}`,
      totalLabel: 'PRODUCT SALES',
      emptyLabel: 'product sales',
      quantityLabel: 'sold',
    },
    sales: {
      slices: salesSlices,
      total: salesSlices.reduce((sum, slice) => sum + slice.value, 0),
      title: 'Sales',
      description: `Value per sale ${periodLabel}`,
      totalLabel: 'TOTAL SALES',
      emptyLabel: 'sales',
    },
    purchase: {
      slices: purchaseSlices,
      total: purchaseSlices.reduce((sum, slice) => sum + slice.value, 0),
      title: 'Purchase',
      description: `Value per purchase ${periodLabel}`,
      totalLabel: 'TOTAL PURCHASES',
      emptyLabel: 'purchases',
    },
    salesCustomer: {
      slices: salesCustomerSlices,
      total: salesCustomerSlices.reduce((sum, slice) => sum + slice.value, 0),
      title: 'Sales customer',
      description: `Sales value by customer ${periodLabel}`,
      totalLabel: 'CUSTOMER SALES',
      emptyLabel: 'customer sales',
      detailLabel: 'sales',
    },
    purchaseCustomer: {
      slices: purchaseCustomerSlices,
      total: purchaseCustomerSlices.reduce((sum, slice) => sum + slice.value, 0),
      title: 'Purchase customer',
      description: `Purchase value by supplier ${periodLabel}`,
      totalLabel: 'SUPPLIER PURCHASES',
      emptyLabel: 'supplier purchases',
      detailLabel: 'purchases',
    },
  }
  const currentChartView = chartViews[selectedChartView]
  const activitySlices = [
    { key: 'sales', label: 'Sales', value: salesTotal, color: '#0f766e' },
    { key: 'purchases', label: 'Purchases', value: purchasesTotal, color: '#49a89e' },
    { key: 'expenses', label: 'Expenses', value: expensesTotal, color: '#d99b35' },
  ]
  const activityTotal = activitySlices.reduce((sum, slice) => sum + slice.value, 0)
  const countCaption = (count, singular) => {
    const plural = `${singular}${count === 1 ? '' : 's'}`
    return showAllDates
      ? `${count} ${plural} across all dates`
      : `${count} ${plural} recorded ${periodIsToday ? 'today' : `on ${selectedDateLabel}`}`
  }
  const lowStockCount = store.getLowStockProducts().length

  const recentTransactions = [
    ...salesForPeriod.map(sale => ({ ...sale, transactionType: 'sale' })),
    ...purchasesForPeriod.map(purchase => ({ ...purchase, transactionType: 'purchase' })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5)

  const metrics = [
    {
      label: showAllDates ? 'Total sales' : periodIsToday ? 'Sales today' : 'Sales on date',
      value: formatMoney(salesTotal),
      caption: countCaption(salesForPeriod.length, 'sale'),
      icon: IndianRupee,
      tone: 'blue',
      to: '/sales',
    },
    {
      label: showAllDates ? 'Total purchases' : periodIsToday ? 'Purchases today' : 'Purchases on date',
      value: formatMoney(purchasesTotal),
      caption: countCaption(purchasesForPeriod.length, 'purchase'),
      icon: ShoppingCart,
      tone: 'violet',
      to: '/purchases',
    },
    {
      label: showAllDates ? 'Total revenue' : 'Revenue',
      value: formatMoney(totalRevenue),
      caption: showAllDates ? 'Across all recorded sales' : `From sales ${periodIsToday ? 'today' : `on ${selectedDateLabel}`}`,
      icon: IndianRupee,
      tone: 'green',
      to: '/reports',
    },
    {
      label: 'Receivables',
      value: formatMoney(store.getTotalReceivables()),
      caption: 'Outstanding customer balances',
      icon: Users,
      tone: 'amber',
      to: '/parties',
    },
    {
      label: 'Low stock',
      value: lowStockCount,
      caption: 'Items at or below their reorder quantity',
      icon: Package,
      tone: lowStockCount > 0 ? 'rose' : 'green',
      to: '/items',
    },
  ]

  const inventoryValue = store.products.reduce(
    (sum, product) => sum + toNumber(product.price) * toNumber(product.stock),
    0
  )
  const customersOnCredit = store.customers.filter(customer => toNumber(customer.balance) > 0).length
  const averageSale = salesForPeriod.length ? salesTotal / salesForPeriod.length : 0

  return (
    <div className="workspace-dashboard">
      <section className="dashboard-welcome">
        <div>
          <p className="dashboard-eyebrow">BUSINESS OVERVIEW</p>
          <h1>Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, {store.currentUser?.fullName?.split(' ')[0] || 'there'}.</h1>
          <p className="dashboard-welcome-copy">Here’s a clear snapshot of your business {periodLabel}.</p>
        </div>
        <div className="dashboard-header-actions">
          <div className="dashboard-date-filter">
            <button
              type="button"
              className="dashboard-date-arrow"
              onClick={() => setSelectedDate(date => shiftDate(date, -1))}
              disabled={showAllDates}
              aria-label="Select previous day"
              title="Previous day"
            >
              <ChevronLeft size={17} />
            </button>
            <label className={`dashboard-date${showAllDates ? ' is-disabled' : ''}`}>
              <CalendarDays size={15} />
              <input
                type="date"
                value={selectedDate}
                max={today}
                disabled={showAllDates}
                onChange={event => {
                  const date = event.target.value
                  setSelectedDate(date && date <= today ? date : today)
                }}
                aria-label="Select dashboard date"
              />
            </label>
            <button
              type="button"
              className="dashboard-date-arrow"
              onClick={() => setSelectedDate(date => date >= today ? today : shiftDate(date, 1))}
              disabled={showAllDates || selectedDate >= today}
              aria-label="Select next day"
              title="Next day"
            >
              <ChevronRight size={17} />
            </button>
            <select
              className="dashboard-date-mode"
              value={showAllDates ? 'all' : 'day'}
              onChange={event => setShowAllDates(event.target.value === 'all')}
              aria-label="Dashboard date range"
            >
              <option value="day">Selected day</option>
              <option value="all">All dates</option>
            </select>
          </div>
          <Link to="/items" className="dashboard-secondary-action"><Plus size={16} /> Add product</Link>
          <Link to="/sale/new" className="dashboard-primary-action"><Plus size={16} /> New sale</Link>
        </div>
      </section>

      <section className="dashboard-metrics" aria-label="Business metrics">
        {metrics.map(metric => {
          const Icon = metric.icon
          return (
            <Link to={metric.to} className={`dashboard-metric-card dashboard-tone-${metric.tone}`} key={metric.label}>
              <span className="dashboard-metric-icon"><Icon size={18} /></span>
              <span className="dashboard-metric-label">{metric.label}</span>
              <strong>{metric.value}</strong>
              <span className="dashboard-metric-caption">{metric.caption}</span>
              <ArrowUpRight className="dashboard-metric-arrow" size={16} />
            </Link>
          )
        })}
      </section>

      {lowStockCount > 0 && (
        <Link to="/items" className="dashboard-stock-alert">
          <span className="dashboard-alert-icon"><AlertCircle size={19} /></span>
          <span>
            <strong>Low stock needs attention</strong>
            <small>{lowStockCount} product{lowStockCount === 1 ? '' : 's'} need{lowStockCount === 1 ? 's' : ''} restocking. Review inventory to plan a reorder.</small>
          </span>
          <ArrowRight size={17} />
        </Link>
      )}

      <section className="dashboard-content-grid">
        <div className="dashboard-panel dashboard-activity-panel">
          <div className="dashboard-panel-heading">
            <div>
              <span className="dashboard-panel-eyebrow">{periodHeading}</span>
              <h2>Recent activity</h2>
            </div>
            <Link to="/sales" className="dashboard-panel-link">View sales <ArrowRight size={14} /></Link>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="dashboard-empty-state">
              <span><Box size={21} /></span>
              <strong>No activity for this period</strong>
              <p>Sales and purchases {periodLabel} will appear here.</p>
              <Link to="/sale/new">Record your first sale <ArrowRight size={14} /></Link>
            </div>
          ) : (
            <div className="dashboard-activity-list">
              {recentTransactions.map((transaction, index) => {
                const isPurchase = transaction.transactionType === 'purchase'
                const party = store.getCustomer(isPurchase ? transaction.supplierId : transaction.customerId)
                return (
                  <div className="dashboard-activity-row" key={`${transaction.transactionType}-${transaction.id || index}`}>
                    <span className={`dashboard-activity-icon ${isPurchase ? 'is-purchase' : 'is-sale'}`}>
                      {isPurchase ? <ShoppingCart size={16} /> : <IndianRupee size={16} />}
                    </span>
                    <span className="dashboard-activity-name">
                      <strong>{party?.name || (isPurchase ? 'Supplier' : 'Unknown customer')}</strong>
                      <small>{isPurchase ? 'Purchase' : 'Sale'} · {new Date(transaction.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>
                    </span>
                    <span className="dashboard-activity-amount">{formatMoney(transaction.total)}</span>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="dashboard-side-panels">
          <div className="dashboard-panel dashboard-inventory-panel">
            <div className="dashboard-panel-heading">
              <div>
                <span className="dashboard-panel-eyebrow">STOCK AT A GLANCE</span>
                <h2>Inventory</h2>
              </div>
              <span className="dashboard-panel-icon"><Package size={18} /></span>
            </div>
            <div className="dashboard-summary-line"><span>Products in catalog</span><strong>{store.products.length}</strong></div>
            <div className="dashboard-summary-line"><span>Estimated stock value</span><strong>{formatMoney(inventoryValue)}</strong></div>
            <Link to="/items" className="dashboard-panel-link">Manage inventory <ArrowRight size={14} /></Link>
          </div>

          <div className="dashboard-panel dashboard-customers-panel">
            <div className="dashboard-panel-heading">
              <div>
                <span className="dashboard-panel-eyebrow">CUSTOMER ACTIVITY</span>
                <h2>Customer balances</h2>
              </div>
              <span className="dashboard-panel-icon dashboard-panel-icon-violet"><Users size={18} /></span>
            </div>
            <div className="dashboard-customer-stats">
              <div><strong>{store.customers.length}</strong><span>Parties</span></div>
              <div><strong>{customersOnCredit}</strong><span>With balance</span></div>
              <div><strong>{formatMoney(averageSale)}</strong><span>Avg. sale {showAllDates ? 'all dates' : periodIsToday ? 'today' : 'selected day'}</span></div>
            </div>
            <Link to="/parties" className="dashboard-panel-link">View parties <ArrowRight size={14} /></Link>
          </div>
        </div>
      </section>

      <section className="dashboard-charts" aria-label={`Business charts for ${periodLabel}`}>
        <div className="dashboard-chart-card dashboard-activity-breakdown">
          <div className="dashboard-chart-heading">
            <div className="dashboard-chart-heading-icon dashboard-chart-heading-pie"><PieChart size={17} /></div>
            <div>
              <label className="sr-only" htmlFor="dashboard-pie-view">Pie chart details</label>
              <select
                id="dashboard-pie-view"
                className="dashboard-chart-view-select"
                value={selectedChartView}
                onChange={event => setSelectedChartView(event.target.value)}
              >
                <option value="product">Product</option>
                <option value="sales">Sales</option>
                <option value="purchase">Purchase</option>
                <option value="salesCustomer">Sales customer</option>
                <option value="purchaseCustomer">Purchase customer</option>
              </select>
              <p>{currentChartView.description}</p>
            </div>
          </div>
          <DashboardPieChart
            key={selectedChartView}
            slices={currentChartView.slices}
            total={currentChartView.total}
            periodHeading={periodHeading}
            totalLabel={currentChartView.totalLabel}
            emptyLabel={currentChartView.emptyLabel}
            quantityLabel={currentChartView.quantityLabel}
            detailLabel={currentChartView.detailLabel}
          />
        </div>

        <div className="dashboard-chart-card">
          <div className="dashboard-chart-heading">
            <div className="dashboard-chart-heading-icon dashboard-chart-heading-bars"><BarChart3 size={17} /></div>
            <div>
              <h2>Transaction totals</h2>
              <p>Compare recorded activity {periodLabel}</p>
            </div>
          </div>
          <div className="dashboard-value-chart" role="list" aria-label="Sales, purchases, and expenses totals">
            {activitySlices.map((slice, index) => {
              const percentage = activityTotal > 0 ? (slice.value / activityTotal) * 100 : 0
              return (
                <div className="dashboard-value-row" key={slice.key} role="listitem">
                  <div className="dashboard-value-row-heading">
                    <span><i style={{ backgroundColor: slice.color }} />{slice.label}</span>
                    <strong>{formatMoney(slice.value)}</strong>
                  </div>
                  <div
                    className="dashboard-value-track"
                    role="progressbar"
                    aria-label={slice.label}
                    aria-valuemin="0"
                    aria-valuemax="100"
                    aria-valuenow={percentage}
                  >
                    <span
                      style={{
                        width: `${percentage}%`,
                        backgroundColor: slice.color,
                        '--dashboard-bar-delay': `${index * 110}ms`,
                      }}
                    />
                  </div>
                </div>
              )
            })}
            {activityTotal === 0 ? (
              <p className="dashboard-value-empty"><Receipt size={16} />No recorded activity for this period.</p>
            ) : null}
          </div>
          <div className="dashboard-chart-total">
            <span>Total activity</span>
            <strong>{formatMoney(activityTotal)}</strong>
          </div>
        </div>
      </section>
    </div>
  )
}
