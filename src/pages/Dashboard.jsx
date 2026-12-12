import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Box,
  CalendarDays,
  IndianRupee,
  Package,
  Plus,
  ShoppingCart,
  Users,
} from 'lucide-react'
import useStore from '../store/useStore'
import { toNumber } from '../utils/math'

const formatMoney = value => `₹${toNumber(value).toLocaleString('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})}`

export default function Dashboard() {
  const store = useStore()
  const [stats, setStats] = useState({
    salesToday: 0,
    purchasesToday: 0,
    receivables: 0,
    lowStockCount: 0,
    totalRevenue: 0,
  })

  useEffect(() => {
    setStats({
      salesToday: store.getTotalTodaysSales(),
      purchasesToday: store.getTotalTodaysPurchases(),
      receivables: store.getTotalReceivables(),
      lowStockCount: store.getLowStockProducts().length,
      totalRevenue: store.getTotalRevenue(),
    })
  }, [store.sales, store.purchases, store.customers, store.products, store.settings])

  const todaysSales = store.getSalesToday()
  const todaysPurchases = store.getPurchasesToday()
  const recentTransactions = [
    ...todaysSales.map(sale => ({ ...sale, transactionType: 'sale' })),
    ...todaysPurchases.map(purchase => ({ ...purchase, transactionType: 'purchase' })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5)

  const metrics = [
    {
      label: 'Sales today',
      value: formatMoney(stats.salesToday),
      caption: `${todaysSales.length} sale${todaysSales.length === 1 ? '' : 's'} recorded`,
      icon: IndianRupee,
      tone: 'blue',
      to: '/sales',
    },
    {
      label: 'Purchases today',
      value: formatMoney(stats.purchasesToday),
      caption: `${todaysPurchases.length} purchase${todaysPurchases.length === 1 ? '' : 's'} recorded`,
      icon: ShoppingCart,
      tone: 'violet',
      to: '/purchases',
    },
    {
      label: 'Total revenue',
      value: formatMoney(stats.totalRevenue),
      caption: 'Across recorded sales',
      icon: IndianRupee,
      tone: 'green',
      to: '/reports',
    },
    {
      label: 'Receivables',
      value: formatMoney(stats.receivables),
      caption: 'Outstanding customer balances',
      icon: Users,
      tone: 'amber',
      to: '/parties',
    },
    {
      label: 'Low stock',
      value: stats.lowStockCount,
      caption: 'Items at or below their reorder quantity',
      icon: Package,
      tone: stats.lowStockCount > 0 ? 'rose' : 'green',
      to: '/items',
    },
  ]

  const inventoryValue = store.products.reduce(
    (sum, product) => sum + toNumber(product.price) * toNumber(product.stock),
    0
  )
  const customersOnCredit = store.customers.filter(customer => toNumber(customer.balance) > 0).length
  const averageSale = todaysSales.length ? stats.salesToday / todaysSales.length : 0

  return (
    <div className="workspace-dashboard">
      <section className="dashboard-welcome">
        <div>
          <p className="dashboard-eyebrow">BUSINESS OVERVIEW</p>
          <h1>Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, {store.currentUser?.fullName?.split(' ')[0] || 'there'}.</h1>
          <p className="dashboard-welcome-copy">Here’s a clear snapshot of your business today.</p>
        </div>
        <div className="dashboard-header-actions">
          <span className="dashboard-date"><CalendarDays size={15} />{new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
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

      {stats.lowStockCount > 0 && (
        <Link to="/items" className="dashboard-stock-alert">
          <span className="dashboard-alert-icon"><AlertCircle size={19} /></span>
          <span>
            <strong>Low stock needs attention</strong>
            <small>{stats.lowStockCount} product{stats.lowStockCount === 1 ? '' : 's'} need{stats.lowStockCount === 1 ? 's' : ''} restocking. Review inventory to plan a reorder.</small>
          </span>
          <ArrowRight size={17} />
        </Link>
      )}

      <section className="dashboard-content-grid">
        <div className="dashboard-panel dashboard-activity-panel">
          <div className="dashboard-panel-heading">
            <div>
              <span className="dashboard-panel-eyebrow">TODAY</span>
              <h2>Recent activity</h2>
            </div>
            <Link to="/sales" className="dashboard-panel-link">View sales <ArrowRight size={14} /></Link>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="dashboard-empty-state">
              <span><Box size={21} /></span>
              <strong>No activity yet today</strong>
              <p>Your new sales and purchases will show up here.</p>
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
              <div><strong>{formatMoney(averageSale)}</strong><span>Avg. sale today</span></div>
            </div>
            <Link to="/parties" className="dashboard-panel-link">View parties <ArrowRight size={14} /></Link>
          </div>
        </div>
      </section>
    </div>
  )
}
