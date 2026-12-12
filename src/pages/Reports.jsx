import React, { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import BalanceSheet from '../components/BalanceSheet'
import BillShareModal from '../components/BillShareModal'
import useStore from '../store/useStore'
import { toNumber } from '../utils/math'
import { printBill, formatBillForShare } from '../utils/billShare'
import {
  ArrowRight,
  BarChart3,
  Calendar,
  Download,
  Filter,
  MoreVertical,
  Plus,
  Printer,
  Search,
  Send,
  Settings,
  TrendingUp,
} from 'lucide-react'

function formatMoney(value) {
  return `Rs. ${toNumber(value).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
}

function formatDate(value) {
  if (!value) return '-'
  return new Date(value).toLocaleDateString('en-GB')
}

const chartMetrics = [
  { key: 'sales', label: 'Sales', color: '#0f766e' },
  { key: 'purchases', label: 'Purchases', color: '#5b8f8a' },
  { key: 'revenue', label: 'Total revenue', color: '#1aa878' },
  { key: 'expenses', label: 'Other expenses', color: '#e49a35' },
  { key: 'profit', label: 'Profit', color: '#37a86f' },
  { key: 'loss', label: 'Loss', color: '#e2606d' },
]

function getReportDateKey(value) {
  return String(value || '').slice(0, 10)
}

function getChartBucket(dateKey, interval) {
  const date = new Date(`${dateKey}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime())) return null

  if (interval === 'month') {
    return {
      key: dateKey.slice(0, 7),
      label: date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' }),
    }
  }

  if (interval === 'week') {
    const start = new Date(date)
    start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7))
    const end = new Date(start)
    end.setUTCDate(end.getUTCDate() + 6)
    const key = start.toISOString().slice(0, 10)
    const labelOptions = { day: 'numeric', month: 'short', timeZone: 'UTC' }
    return {
      key,
      label: `${start.toLocaleDateString('en-IN', labelOptions)} – ${end.toLocaleDateString('en-IN', labelOptions)}`,
    }
  }

  return {
    key: dateKey,
    label: date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
  }
}

function ReportChart({ rows, series, chartType }) {
  const width = 960
  const height = 340
  const left = 78
  const right = 22
  const top = 20
  const bottom = 52
  const plotWidth = width - left - right
  const plotHeight = height - top - bottom
  const values = rows.flatMap(row => series.map(metric => toNumber(row[metric.key])))
  const maxValue = values.reduce((maximum, value) => Math.max(maximum, value), 1)
  const labelStep = Math.max(1, Math.ceil(rows.length / 12))

  const yForValue = value => top + plotHeight - (toNumber(value) / maxValue) * plotHeight
  const xForIndex = index => left + (rows.length === 1 ? plotWidth / 2 : (index / (rows.length - 1)) * plotWidth)
  const getLinePath = metric => {
    const points = rows.map((row, index) => ({
      x: xForIndex(index),
      y: yForValue(row[metric.key]),
    }))
    if (points.length < 2) return ''

    return points.reduce((path, point, index) => {
      if (index === 0) return `M ${point.x} ${point.y}`
      const previous = points[index - 1]
      const midpoint = (previous.x + point.x) / 2
      return `${path} C ${midpoint} ${previous.y}, ${midpoint} ${point.y}, ${point.x} ${point.y}`
    }, '')
  }

  return (
    <svg
      className="report-chart-svg"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`${chartType === 'histogram' ? 'Histogram' : 'Line graph'} of selected business metrics`}
    >
      {[0, 1, 2, 3, 4].map(tick => {
        const value = maxValue * (4 - tick) / 4
        const y = top + (plotHeight * tick) / 4
        return (
          <g key={tick}>
            <line x1={left} y1={y} x2={width - right} y2={y} className="report-chart-gridline" />
            <text x={left - 10} y={y + 4} textAnchor="end" className="report-chart-axis-label">
              {`₹${toNumber(value).toLocaleString('en-IN', { notation: 'compact', maximumFractionDigits: 1 })}`}
            </text>
          </g>
        )
      })}

      {chartType === 'histogram' ? (
        rows.map((row, rowIndex) => {
          const groupWidth = plotWidth / rows.length
          const barWidth = Math.max(1.5, Math.min(22, groupWidth / (series.length * 1.25)))
          const totalWidth = barWidth * series.length
          const groupStart = left + rowIndex * groupWidth + (groupWidth - totalWidth) / 2
          return (
            <g key={row.key}>
              {series.map((metric, metricIndex) => {
                const value = toNumber(row[metric.key])
                const y = yForValue(value)
                return (
                  <rect
                    key={metric.key}
                    className="report-chart-bar"
                    x={groupStart + metricIndex * barWidth}
                    y={y}
                    width={Math.max(1, barWidth - 2)}
                    height={Math.max(0, top + plotHeight - y)}
                    rx="2"
                    fill={metric.color}
                    style={{ '--bar-delay': `${(rowIndex * series.length + metricIndex) * 35}ms` }}
                  >
                    <title>{`${row.label} · ${metric.label}: ${formatMoney(value)}`}</title>
                  </rect>
                )
              })}
            </g>
          )
        })
      ) : (
        series.map(metric => (
          <g key={metric.key}>
            {rows.length > 1 && (
              <path
                className="report-chart-line"
                d={getLinePath(metric)}
                fill="none"
                stroke={metric.color}
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                pathLength="1"
                style={{ '--line-delay': `${series.indexOf(metric) * 130}ms` }}
              >
                <title>{`${metric.label} · total: ${formatMoney(rows.reduce((sum, row) => sum + toNumber(row[metric.key]), 0))}`}</title>
              </path>
            )}
            {rows.map((row, index) => (
              <circle
                className="report-chart-point"
                key={row.key}
                cx={xForIndex(index)}
                cy={yForValue(row[metric.key])}
                r="3.5"
                fill={metric.color}
                stroke="white"
                strokeWidth="1.5"
                style={{ '--point-delay': `${index * 35}ms` }}
              >
                <title>{`${row.label} · ${metric.label}: ${formatMoney(row[metric.key])}`}</title>
              </circle>
            ))}
          </g>
        ))
      )}

      {rows.map((row, index) => {
        if (index % labelStep !== 0 && index !== rows.length - 1) return null
        const x = chartType === 'histogram'
          ? left + index * (plotWidth / rows.length) + (plotWidth / rows.length) / 2
          : xForIndex(index)
        return (
          <text key={row.key} x={x} y={height - 18} textAnchor="middle" className="report-chart-axis-label">
            {row.label}
          </text>
        )
      })}
    </svg>
  )
}

function RevenuePieChart({ totals }) {
  const slices = [
    { key: 'productRevenue', label: 'Product revenue', color: '#0f766e', value: totals.productRevenue },
    { key: 'serviceRevenue', label: 'Service & other charges', color: '#5b8f8a', value: totals.serviceRevenue },
  ].filter(slice => slice.value > 0)
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  const radius = 65
  const circumference = 2 * Math.PI * radius
  let offset = 0

  return (
    <div className="report-pie-card">
      <div className="report-chart-card-heading">
        <div>
          <h3>Revenue mix</h3>
          <p>Product sales compared with service charges</p>
        </div>
      </div>
      {total <= 0 ? (
        <div className="report-pie-empty">
          <BarChart3 size={22} />
          <strong>No revenue in this range</strong>
          <span>Adjust the date filter to view the revenue mix.</span>
        </div>
      ) : (
        <>
          <svg className="report-pie-svg" viewBox="0 0 220 220" role="img" aria-label="Pie chart showing product and service revenue mix">
            <circle className="report-pie-track" cx="110" cy="110" r={radius} />
            <g transform="rotate(-90 110 110)">
              {slices.map((slice, index) => {
                const length = (slice.value / total) * circumference
                const percentage = (slice.value / total) * 100
                const sliceOffset = offset
                offset += length
                return (
                  <circle
                    className="report-pie-slice"
                    key={slice.key}
                    cx="110"
                    cy="110"
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth="25"
                    strokeDasharray={`${length} ${circumference - length}`}
                    strokeDashoffset={-sliceOffset}
                    style={{
                      '--pie-circumference': circumference,
                      '--pie-length': length,
                      '--pie-delay': `${index * 150}ms`,
                    }}
                  >
                    <title>{`${slice.label}: ${formatMoney(slice.value)} (${percentage.toFixed(1)}%)`}</title>
                  </circle>
                )
              })}
            </g>
            <text x="110" y="104" textAnchor="middle" className="report-pie-total-label">TOTAL REVENUE</text>
            <text x="110" y="126" textAnchor="middle" className="report-pie-total">{formatMoney(total)}</text>
          </svg>
          <div className="report-pie-legend">
            {slices.map(slice => (
              <div className="report-pie-legend-item" key={slice.key}>
                <span className="report-pie-legend-dot" style={{ backgroundColor: slice.color }} />
                <span>{slice.label}</span>
                <strong>{formatMoney(slice.value)}</strong>
                <small>{((slice.value / total) * 100).toFixed(1)}%</small>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export default function Reports() {
  const store = useStore()
  const [reportType, setReportType] = useState('sales')
  const [query, setQuery] = useState('')
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0])
  const [fromDate, setFromDate] = useState(() => {
    const date = new Date()
    date.setDate(1)
    return date.toISOString().split('T')[0]
  })
  const [toDate, setToDate] = useState(() => new Date().toISOString().split('T')[0])
  const [shareModalOpen, setShareModalOpen] = useState(false)
  const [selectedSale, setSelectedSale] = useState(null)
  const [chartType, setChartType] = useState('histogram')
  const [chartInterval, setChartInterval] = useState('day')
  const [selectedChartMetrics, setSelectedChartMetrics] = useState(() => chartMetrics.map(metric => metric.key))

  const chartRows = useMemo(() => {
    const buckets = new Map()
    const getRow = value => {
      const dateKey = getReportDateKey(value)
      if (dateKey.length !== 10 || (fromDate && dateKey < fromDate) || (toDate && dateKey > toDate)) return null
      const bucket = getChartBucket(dateKey, chartInterval)
      if (!bucket) return null

      if (!buckets.has(bucket.key)) {
        buckets.set(bucket.key, {
          ...bucket,
          sales: 0,
          purchases: 0,
          revenue: 0,
          productRevenue: 0,
          serviceRevenue: 0,
          expenses: 0,
        })
      }
      return buckets.get(bucket.key)
    }

    store.sales.forEach(sale => {
      const row = getRow(sale.date)
      if (!row) return
      const serviceRevenue = [
        sale.mechanicCharge,
        sale.labourCharge,
        sale.installationCharge,
        sale.serviceCharge,
        sale.otherCharges,
      ].reduce((sum, value) => sum + toNumber(value), 0)
        + (Array.isArray(sale.customCharges)
          ? sale.customCharges.reduce((sum, charge) => sum + toNumber(charge.amount), 0)
          : 0)
      const productRevenue = (Array.isArray(sale.items) ? sale.items : [])
        .reduce((sum, item) => sum + toNumber(item.amount), 0)

      row.sales += toNumber(sale.total)
      row.productRevenue += productRevenue
      row.serviceRevenue += serviceRevenue
      row.revenue += productRevenue + serviceRevenue
    })

    store.purchases.forEach(purchase => {
      const row = getRow(purchase.date)
      if (row) row.purchases += toNumber(purchase.total)
    })

    store.expenses.forEach(expense => {
      const row = getRow(expense.date)
      if (row) row.expenses += toNumber(expense.amount)
    })

    return Array.from(buckets.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .map(row => {
        const net = row.sales - row.purchases - row.expenses
        return {
          ...row,
          profit: Math.max(0, net),
          loss: Math.max(0, -net),
        }
      })
  }, [store.sales, store.purchases, store.expenses, fromDate, toDate, chartInterval])

  const chartSummary = useMemo(() => {
    const totals = chartRows.reduce((summaryRows, row) => ({
      sales: summaryRows.sales + row.sales,
      purchases: summaryRows.purchases + row.purchases,
      revenue: summaryRows.revenue + row.revenue,
      productRevenue: summaryRows.productRevenue + row.productRevenue,
      serviceRevenue: summaryRows.serviceRevenue + row.serviceRevenue,
      expenses: summaryRows.expenses + row.expenses,
      profit: summaryRows.profit + row.profit,
      loss: summaryRows.loss + row.loss,
    }), { sales: 0, purchases: 0, revenue: 0, productRevenue: 0, serviceRevenue: 0, expenses: 0, profit: 0, loss: 0 })
    return totals
  }, [chartRows])

  const visibleChartMetrics = chartMetrics.filter(metric => selectedChartMetrics.includes(metric.key))

  const salesRows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return store.sales
      .filter(sale => {
        const date = sale.date?.slice(0, 10)
        return (!fromDate || date >= fromDate) && (!toDate || date <= toDate)
      })
      .filter(sale => {
        if (!needle) return true
        const party = store.getCustomer(sale.customerId)
        return [sale.id, party?.name, sale.paymentMode, sale.total]
          .filter(Boolean)
          .some(value => String(value).toLowerCase().includes(needle))
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date))
  }, [store.sales, store.customers, query, fromDate, toDate])

  const salesSummary = useMemo(() => {
    const total = salesRows.reduce((sum, sale) => sum + toNumber(sale.total), 0)
    const received = salesRows.reduce((sum, sale) => {
      if (sale.received !== undefined) return sum + toNumber(sale.received)
      return sum + (sale.paymentMode === 'cash' ? toNumber(sale.total) : 0)
    }, 0)
    return {
      total,
      received,
      balance: Math.max(0, total - received),
    }
  }, [salesRows])

  const dayBookTransactions = useMemo(() => {
    const sales = store.sales.filter(s => s.date.startsWith(selectedDate))
    const purchases = store.purchases.filter(p => p.date.startsWith(selectedDate))
    const expenses = store.expenses.filter(e => e.date.startsWith(selectedDate))

    return [
      ...sales.map(s => ({
        id: `s-${s.id}`,
        date: s.date,
        type: 'Sale',
        description: `Sale (${store.getCustomer(s.customerId)?.name || 'Unknown'})`,
        debit: toNumber(s.total),
        credit: 0,
      })),
      ...purchases.map(p => ({
        id: `p-${p.id}`,
        date: p.date,
        type: 'Purchase',
        description: `Purchase (${store.getCustomer(p.supplierId)?.name || 'Supplier'})`,
        debit: 0,
        credit: toNumber(p.total),
      })),
      ...expenses.map(e => ({
        id: `e-${e.id}`,
        date: e.date,
        type: 'Expense',
        description: e.description,
        debit: 0,
        credit: toNumber(e.amount),
      })),
    ].sort((a, b) => new Date(b.date) - new Date(a.date))
  }, [store.sales, store.purchases, store.expenses, store.customers, selectedDate])

  const summary = useMemo(() => {
    const totalSales = store.sales.reduce((sum, sale) => sum + toNumber(sale.total), 0)
    const totalPurchases = store.purchases.reduce((sum, purchase) => sum + toNumber(purchase.total), 0)
    const totalExpenses = store.expenses.reduce((sum, expense) => sum + toNumber(expense.amount), 0)
    const inventoryValue = store.products.reduce(
      (sum, product) => sum + toNumber(product.price) * toNumber(product.stock),
      0
    )

    return {
      totalSales,
      totalPurchases,
      totalExpenses,
      inventoryValue,
      netProfit: totalSales - totalPurchases - totalExpenses,
    }
  }, [store.products, store.sales, store.purchases, store.expenses])

  const balanceSheet = useMemo(() => {
    const stockValue = store.products.reduce((sum, p) => sum + toNumber(p.price) * toNumber(p.stock), 0)
    const totalReceivables = store.customers.reduce((sum, c) => sum + Math.max(0, toNumber(c.balance)), 0)
    const totalPayables = store.customers.reduce((sum, c) => sum + Math.max(0, -toNumber(c.balance)), 0)

    return {
      assets: [
        { name: 'Stock-in-Hand', amount: stockValue },
        { name: 'Receivables (Debtors)', amount: totalReceivables },
      ],
      liabilities: [{ name: 'Payables (Creditors)', amount: totalPayables }],
      equity: [{ name: 'Net Profit / (Loss)', amount: summary.netProfit }],
    }
  }, [store.products, store.customers, summary.netProfit])

  function exportSalesCsv() {
    const rows = [
      ['Date', 'Invoice no', 'Party Name', 'Transaction', 'Payment Type', 'Amount', 'Balance'],
      ...salesRows.map(sale => {
        const party = store.getCustomer(sale.customerId)
        const received = sale.received !== undefined ? toNumber(sale.received) : toNumber(sale.total)
        return [
          formatDate(sale.date),
          sale.id,
          party?.name || 'Unknown',
          'Sale',
          sale.paymentMode || 'Cash',
          toNumber(sale.total),
          Math.max(0, toNumber(sale.total) - received),
        ]
      }),
    ]
    const blob = new Blob([rows.map(row => row.join(',')).join('\n')], { type: 'text/csv' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'sale-invoices.csv'
    a.click()
    window.URL.revokeObjectURL(url)
  }

  const handlePrintBill = (sale) => {
    const formattedBill = formatBillForShare(sale, {
      products: store.products,
      customers: store.customers,
      businesses: store.businesses,
      currentUser: store.currentUser,
    })
    printBill(formattedBill)
  }

  const handleOpenShareModal = (sale) => {
    setSelectedSale(sale)
    setShareModalOpen(true)
  }

  const handleCloseShareModal = () => {
    setShareModalOpen(false)
    setSelectedSale(null)
  }

  return (
    <div className="reports-page space-y-4">
      <div className="reports-page-heading">
        <div>
          <span className="reports-page-eyebrow">BUSINESS REPORTING</span>
          <h1 className="reports-page-title">
            Reports
            <span className="reports-title-chart" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
            </span>
          </h1>
          <p>Review transactions, balances, and business performance.</p>
        </div>
      </div>

      <div className="bg-white border rounded-lg shadow-sm">
        <div className="px-4 py-3 border-b flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border rounded text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                placeholder="Search Transactions"
              />
            </div>
            <select
              value={reportType}
              onChange={e => setReportType(e.target.value)}
              className="px-3 py-2 border rounded text-sm font-semibold"
            >
              <option value="charts">Visual analytics</option>
              <option value="sales">Sale Invoices</option>
              <option value="daybook">Day Book</option>
              <option value="balance">Balance Sheet</option>
              <option value="summary">Summary</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/sale/new"
              className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-full text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              Add Sale
            </Link>
            <Link
              to="/purchase/new"
              className="inline-flex items-center gap-2 bg-sky-50 hover:bg-sky-100 text-sky-700 px-4 py-2 rounded-full text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              Add Purchase
            </Link>
          </div>
        </div>

        {reportType === 'sales' && (
          <>
            <div className="px-4 py-4 border-b bg-slate-50 flex flex-wrap items-center gap-3">
              <span className="text-sm font-semibold text-gray-700">Filter by :</span>
              <select className="px-3 py-2 rounded-full bg-sky-50 text-sm border border-sky-100">
                <option>This Month</option>
              </select>
              <div className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-sky-50 text-sm border border-sky-100">
                <Calendar className="w-4 h-4 text-gray-500" />
                <input
                  type="date"
                  value={fromDate}
                  onChange={e => setFromDate(e.target.value)}
                  className="bg-transparent outline-none"
                />
                <span>To</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={e => setToDate(e.target.value)}
                  className="bg-transparent outline-none"
                />
              </div>
              <select className="px-3 py-2 rounded-full bg-sky-50 text-sm border border-sky-100">
                <option>All Firms</option>
              </select>
              <select className="px-3 py-2 rounded-full bg-sky-50 text-sm border border-sky-100">
                <option>All Users</option>
              </select>
            </div>

            <div className="reports-sales-overview p-4 border-b">
              <div className="w-full sm:w-80 rounded border border-purple-100 bg-purple-50/60 p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-purple-700">Total Sales Amount</p>
                    <p className="text-2xl font-bold text-slate-800 mt-1">{formatMoney(salesSummary.total)}</p>
                  </div>
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-100 rounded-full px-2 py-1">
                    100%
                  </span>
                </div>
                <div className="flex gap-4 text-sm mt-4 text-purple-700">
                  <span>Received: <b>{formatMoney(salesSummary.received)}</b></span>
                  <span>Balance: <b>{formatMoney(salesSummary.balance)}</b></span>
                </div>
              </div>
              <button
                type="button"
                className={`reports-visual-entry ${reportType === 'charts' ? 'is-active' : ''}`}
                onClick={() => setReportType('charts')}
                aria-pressed={reportType === 'charts'}
              >
                <span className="reports-visual-entry-icon"><BarChart3 size={19} /></span>
                <span><strong>Visual analytics</strong><small>Explore trends and revenue mix</small></span>
                <ArrowRight size={17} />
              </button>
            </div>

            <div className="px-4 py-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-800">Transactions</h3>
                <div className="flex items-center gap-4 text-gray-500">
                  <Search className="w-5 h-5" />
                  <BarChart3 className="w-5 h-5" />
                  <button onClick={exportSalesCsv} title="Export CSV">
                    <Download className="w-5 h-5 text-emerald-600" />
                  </button>
                  <Printer className="w-5 h-5" />
                  <Settings className="w-5 h-5" />
                </div>
              </div>

              <div className="border rounded overflow-hidden">
                <div className="overflow-x-auto"><table className="min-w-[760px] w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b text-gray-600">
                      {['Date', 'Invoice no', 'Party Name', 'Transaction', 'Payment Type', 'Amount', 'Balance', 'Actions'].map(label => (
                        <th key={label} className="px-3 py-3 text-left font-semibold">
                          <span className="inline-flex items-center gap-2">
                            {label}
                            {!['Actions'].includes(label) && <Filter className="w-3 h-3 text-gray-400" />}
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {salesRows.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="px-4 py-8 text-center text-gray-500">
                          No sale invoices found.
                        </td>
                      </tr>
                    ) : (
                      salesRows.map(sale => {
                        const party = store.getCustomer(sale.customerId)
                        const received = sale.received !== undefined ? toNumber(sale.received) : toNumber(sale.total)
                        const balance = Math.max(0, toNumber(sale.total) - received)
                        return (
                          <tr key={sale.id} className="border-b hover:bg-gray-50">
                            <td className="px-3 py-3">{formatDate(sale.date)}</td>
                            <td className="px-3 py-3 text-right">{sale.id}</td>
                            <td className="px-3 py-3">{party?.name || 'Unknown'}</td>
                            <td className="px-3 py-3 font-semibold">Sale</td>
                            <td className="px-3 py-3">{sale.paymentMode || 'Cash'}</td>
                            <td className="px-3 py-3 text-right font-semibold">{formatMoney(sale.total)}</td>
                            <td className="px-3 py-3 text-right">{formatMoney(balance)}</td>
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => handlePrintBill(sale)}
                                  className="p-2 hover:bg-gray-200 rounded transition text-gray-600 hover:text-gray-900"
                                  title="Print bill"
                                >
                                  <Printer className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleOpenShareModal(sale)}
                                  className="p-2 hover:bg-gray-200 rounded transition text-gray-600 hover:text-gray-900"
                                  title="Share bill"
                                >
                                  <Send className="w-4 h-4" />
                                </button>
                                <button className="p-2 hover:bg-gray-200 rounded transition text-gray-600 hover:text-gray-900">
                                  <MoreVertical className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table></div>
              </div>
            </div>
          </>
        )}
      </div>

      {reportType === 'daybook' && (
        <div className="bg-white border rounded-lg p-4">
          <div className="flex items-center gap-3 mb-4">
            <Calendar className="w-5 h-5 text-sky-600" />
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="px-3 py-2 border rounded text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            <span className="text-sm text-gray-600">{dayBookTransactions.length} transaction(s)</span>
          </div>
          <div className="border rounded overflow-hidden">
            <div className="overflow-x-auto"><table className="min-w-[600px] w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b">
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-left">Description</th>
                  <th className="px-4 py-3 text-left">Type</th>
                  <th className="px-4 py-3 text-right">Debit</th>
                  <th className="px-4 py-3 text-right">Credit</th>
                </tr>
              </thead>
              <tbody>
                {dayBookTransactions.map(txn => (
                  <tr key={txn.id} className="border-b">
                    <td className="px-4 py-3">{formatDate(txn.date)}</td>
                    <td className="px-4 py-3">{txn.description}</td>
                    <td className="px-4 py-3">{txn.type}</td>
                    <td className="px-4 py-3 text-right">{txn.debit ? formatMoney(txn.debit) : '-'}</td>
                    <td className="px-4 py-3 text-right">{txn.credit ? formatMoney(txn.credit) : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>

          {selectedSale && (
            <BillShareModal
              isOpen={shareModalOpen}
              onClose={handleCloseShareModal}
              sale={selectedSale}
              storeData={{
                products: store.products,
                customers: store.customers,
                businesses: store.businesses,
                currentUser: store.currentUser,
              }}
            />
          )}
        </div>
      )}

      {reportType === 'balance' && <BalanceSheet data={balanceSheet} />}

      {reportType === 'summary' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            ['Total Sales', summary.totalSales],
            ['Total Purchases', summary.totalPurchases],
            ['Total Expenses', summary.totalExpenses],
            ['Inventory Value', summary.inventoryValue],
            ['Net Profit', summary.netProfit],
          ].map(([label, value]) => (
            <div key={label} className="bg-white border rounded-lg p-5">
              <p className="text-xs text-gray-500 font-semibold">{label}</p>
              <p className="text-2xl font-bold text-slate-900 mt-2">{formatMoney(value)}</p>
            </div>
          ))}
        </div>
      )}

      {reportType === 'charts' && (
        <section className="report-analytics">
          <div className="report-analytics-heading">
            <div>
              <span className="report-analytics-eyebrow"><BarChart3 size={14} /> BUSINESS PERFORMANCE</span>
              <h2>Visual analytics</h2>
              <p>Compare sales, purchases, revenue, expenses, and net results for the selected period.</p>
            </div>
          </div>

          <div className="report-analytics-controls">
            <label>
              <span>From</span>
              <input aria-label="Chart start date" type="date" value={fromDate} onChange={event => setFromDate(event.target.value)} />
            </label>
            <label>
              <span>To</span>
              <input aria-label="Chart end date" type="date" value={toDate} onChange={event => setToDate(event.target.value)} />
            </label>
            <label>
              <span>Group by</span>
              <select aria-label="Chart time grouping" value={chartInterval} onChange={event => setChartInterval(event.target.value)}>
                <option value="day">Day</option>
                <option value="week">Week</option>
                <option value="month">Month</option>
              </select>
            </label>
            <div className="report-chart-type-control" role="group" aria-label="Chart type">
              <button type="button" className={chartType === 'histogram' ? 'is-selected' : ''} aria-pressed={chartType === 'histogram'} onClick={() => setChartType('histogram')}>
                <BarChart3 size={15} /> Histogram
              </button>
              <button type="button" className={chartType === 'line' ? 'is-selected' : ''} aria-pressed={chartType === 'line'} onClick={() => setChartType('line')}>
                <TrendingUp size={15} /> Line graph
              </button>
            </div>
          </div>

          <div className="report-chart-stats">
            {chartMetrics.map(metric => (
              <div className="report-chart-stat" key={metric.key} style={{ '--metric-color': metric.color }}>
                <span>{metric.label}</span>
                <strong>{formatMoney(chartSummary[metric.key])}</strong>
              </div>
            ))}
          </div>

          <div className="report-visual-grid">
            <div className="report-chart-card">
              <div className="report-chart-card-heading">
                <div>
                  <h3>{chartType === 'histogram' ? 'Performance histogram' : 'Performance line graph'}</h3>
                  <p>{chartRows.length} {chartInterval === 'day' ? 'day' : chartInterval} period{chartRows.length === 1 ? '' : 's'} in range</p>
                </div>
                <span className="report-chart-unit">Amounts in ₹</span>
              </div>

              <div className="report-chart-metric-filters" aria-label="Choose chart metrics">
                {chartMetrics.map(metric => {
                  const isSelected = selectedChartMetrics.includes(metric.key)
                  return (
                    <button
                      type="button"
                      key={metric.key}
                      className={isSelected ? 'is-selected' : ''}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedChartMetrics(current => (
                        current.includes(metric.key)
                          ? current.filter(key => key !== metric.key)
                          : [...current, metric.key]
                      ))}
                    >
                      <span style={{ backgroundColor: metric.color }} />
                      {metric.label}
                    </button>
                  )
                })}
              </div>

              {chartRows.length === 0 ? (
                <div className="report-chart-empty">
                  <BarChart3 size={24} />
                  <strong>No transactions in this date range</strong>
                  <p>Adjust the dates to include sales, purchases, or expenses.</p>
                </div>
              ) : visibleChartMetrics.length === 0 ? (
                <div className="report-chart-empty">
                  <Filter size={22} />
                  <strong>Select at least one metric</strong>
                  <p>Use the metric filters above to add data to the chart.</p>
                </div>
              ) : (
                <div className="report-chart-plot">
                  <ReportChart
                    key={`${chartType}-${chartInterval}-${fromDate}-${toDate}`}
                    rows={chartRows}
                    series={visibleChartMetrics}
                    chartType={chartType}
                  />
                </div>
              )}
            </div>

            <RevenuePieChart totals={chartSummary} />
          </div>

          <div className="report-chart-table-card">
            <div className="report-chart-card-heading">
              <div>
                <h3>Period breakdown</h3>
                <p>Detailed totals for the active date range and grouping.</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="report-chart-table">
                <thead>
                  <tr>
                    <th>Period</th>
                    <th>Sales</th>
                    <th>Purchases</th>
                    <th>Total revenue</th>
                    <th>Other expenses</th>
                    <th>Profit</th>
                    <th>Loss</th>
                  </tr>
                </thead>
                <tbody>
                  {chartRows.map(row => (
                    <tr key={row.key}>
                      <td>{row.label}</td>
                      <td>{formatMoney(row.sales)}</td>
                      <td>{formatMoney(row.purchases)}</td>
                      <td>{formatMoney(row.revenue)}</td>
                      <td>{formatMoney(row.expenses)}</td>
                      <td>{formatMoney(row.profit)}</td>
                      <td>{formatMoney(row.loss)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th>Total</th>
                    <th>{formatMoney(chartSummary.sales)}</th>
                    <th>{formatMoney(chartSummary.purchases)}</th>
                    <th>{formatMoney(chartSummary.revenue)}</th>
                    <th>{formatMoney(chartSummary.expenses)}</th>
                    <th>{formatMoney(chartSummary.profit)}</th>
                    <th>{formatMoney(chartSummary.loss)}</th>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
          <p className="report-chart-note">
            Total revenue is calculated from product line amounts and service charges. Profit or loss is calculated per selected period as sales minus purchases and other expenses; totals sum positive and negative periods separately.
          </p>
        </section>
      )}
    </div>
  )
}
