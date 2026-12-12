import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Filter, Printer, Download, ArrowUpDown, Eye, X, Trash2, Share2, Edit, RotateCcw } from 'lucide-react'
import html2pdf from 'html2pdf.js'
import * as XLSX from 'xlsx'
import useStore from '../store/useStore'
import { toNumber } from '../utils/math'
import { formatBillForShare, printBill } from '../utils/billShare'
import BillShareModal from '../components/BillShareModal'
import DeleteConfirmModal from '../components/DeleteConfirmModal'

const PAGE_SIZES = [10, 20, 50]

function formatDate(value) {
  if (!value) return '-'
  return new Date(value).toLocaleDateString('en-GB')
}

function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function getRecordSortTimestamp(record) {
  const billingTime = Date.parse(record.billingTime || '')
  if (Number.isFinite(billingTime)) return billingTime

  const idTimestamp = Number(record.id)
  if (Number.isFinite(idTimestamp) && idTimestamp > 1e12) return idTimestamp

  const createdAt = Date.parse(record.createdAt || '')
  if (Number.isFinite(createdAt)) return createdAt

  const date = Date.parse(record.date || '')
  return Number.isFinite(date) ? date : 0
}

function downloadCsv(headers, rows, filename) {
  const csvContent = [headers, ...rows].map(row => row.map(value => `"${String(value ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function exportXlsx(headers, rows, filename) {
  const worksheetData = [headers, ...rows]
  const worksheet = XLSX.utils.aoa_to_sheet(worksheetData)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1')
  XLSX.writeFile(workbook, filename)
}

export default function TransactionHistory({ type }) {
  const store = useStore()
  const [query, setQuery] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [selectedParty, setSelectedParty] = useState('')
  const [selectedPaymentMode, setSelectedPaymentMode] = useState('')
  const [selectedStatus, setSelectedStatus] = useState('')
  const [sortField, setSortField] = useState('date')
  const [sortDirection, setSortDirection] = useState('desc')
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0])
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedRecord, setSelectedRecord] = useState(null)
  const [shareRecord, setShareRecord] = useState(null)
  const [message, setMessage] = useState(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const tableRef = useRef(null)

  // Payment modal state
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('')
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().split('T')[0])
  const [paymentNotes, setPaymentNotes] = useState('')
  const [paymentSaving, setPaymentSaving] = useState(false)
  const [editingRecord, setEditingRecord] = useState(false)
  const [editItems, setEditItems] = useState([])
  const [showReturnEditor, setShowReturnEditor] = useState(false)
  const [returnQuantities, setReturnQuantities] = useState({})
  const [returnReason, setReturnReason] = useState('')
  const [savingTransactionChange, setSavingTransactionChange] = useState(false)
  // Delete confirmation modal state
  const [confirmDelete, setConfirmDelete] = useState(null)

  const isSales = type === 'sales'
  const title = isSales ? 'Sales History' : 'Purchase History'
  const partyLabel = isSales ? 'Customer' : 'Supplier'
  const records = useMemo(() => (isSales ? store.sales : store.purchases), [store.sales, store.purchases, isSales])
  const partyOptions = useMemo(() => {
    if (isSales) {
      return store.customers.filter(c => (c.type || 'selling') !== 'purchased')
    }
    return store.customers.filter(c => (c.type || '') === 'purchased')
  }, [store.customers, isSales])

  const recordsWithDerived = useMemo(() => {
    return records.map(record => {
      const party = isSales ? store.getCustomer(record.customerId) : store.getCustomer(record.supplierId)
      const partyName = party?.name || 'Unknown'
      const items = Array.isArray(record.items) ? record.items : []
      const returnTotal = (Array.isArray(record.returns) ? record.returns : [])
        .reduce((sum, entry) => sum + toNumber(entry.total), 0)
      const itemSummary = items
        .map(item => {
          const product = store.getProduct(item.productId)
          return `${product?.name || item.productId || 'Unknown'} x${toNumber(item.qty)}`
        })
        .join(', ')
      const totalQty = items.reduce((sum, item) => sum + toNumber(item.qty), 0)
      const invoice = `${isSales ? 'INV' : 'PUR'}-${record.id}`
      const date = record.date ? record.date.slice(0, 10) : ''
      const paymentMode = record.paymentMode || 'cash'
      const total = Math.max(0, toNumber(record.total))
      // Compute received amount from payments array if present, otherwise fall back to legacy fields
      let received = toNumber(record.originalTotal, total + returnTotal)
      if (Array.isArray(record.payments) && record.payments.length > 0) {
        received = record.payments.reduce((s, p) => s + toNumber(p.amount), 0)
      } else if (record.received !== undefined) {
        received = toNumber(record.received)
      }
      received = Math.max(0, received - returnTotal)
      const balance = Math.max(0, total - received)
      const status = isSales ? (balance > 0 ? 'Pending' : 'Paid') : (balance === 0 ? 'Paid' : 'Pending')
      const state = record.stateOfSupply || '-'
      const note = record.billingAddress || record.note || ''
      return {
        ...record,
        invoice,
        partyName,
        itemSummary,
        totalQty,
        status,
        date,
        paymentMode,
        total,
        returnTotal,
        received,
        balance,
        sortTimestamp: getRecordSortTimestamp(record),
        state,
        note,
      }
    })
  }, [records, store, isSales])

  const paymentModes = useMemo(() => {
    return Array.from(new Set(recordsWithDerived.map(r => r.paymentMode))).filter(Boolean)
  }, [recordsWithDerived])

  const filteredRecords = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return recordsWithDerived.filter(record => {
      if (dateFrom && record.date < dateFrom) return false
      if (dateTo && record.date > dateTo) return false
      if (selectedParty && ((isSales ? record.customerId : record.supplierId) || '') !== selectedParty) return false
      if (selectedPaymentMode && record.paymentMode !== selectedPaymentMode) return false
      if (selectedStatus && record.status !== selectedStatus) return false
      if (!needle) return true
      const searched = [
        record.invoice,
        record.partyName,
        record.paymentMode,
        record.status,
        record.itemSummary,
        record.note,
        record.date,
        record.total,
        record.balance,
        record.state,
      ]
        .filter(Boolean)
        .some(value => String(value).toLowerCase().includes(needle))
      return searched
    })
  }, [recordsWithDerived, dateFrom, dateTo, selectedParty, selectedPaymentMode, selectedStatus, query, isSales])

  const sortedRecords = useMemo(() => {
    const rows = [...filteredRecords]
    rows.sort((a, b) => {
      const aValue = a[sortField]
      const bValue = b[sortField]
      if (aValue === bValue && sortField !== 'date') return 0
      let compare = 0
      if (sortField === 'date') {
        compare = (Date.parse(aValue || '') || 0) - (Date.parse(bValue || '') || 0)
        if (compare === 0) compare = a.sortTimestamp - b.sortTimestamp
        if (compare === 0) {
          compare = String(a.id || '').localeCompare(String(b.id || ''), undefined, { numeric: true })
        }
      } else if (typeof aValue === 'number' && typeof bValue === 'number') {
        compare = aValue - bValue
      } else {
        compare = String(aValue || '').localeCompare(String(bValue || ''), undefined, { numeric: true })
      }
      return sortDirection === 'asc' ? compare : -compare
    })
    return rows
  }, [filteredRecords, sortField, sortDirection])

  useEffect(() => {
    setCurrentPage(1)
  }, [filteredRecords.length, pageSize])

  const pageCount = Math.max(1, Math.ceil(sortedRecords.length / pageSize))
  const visibleRows = useMemo(() => {
    const fromIndex = (currentPage - 1) * pageSize
    return sortedRecords.slice(fromIndex, fromIndex + pageSize)
  }, [sortedRecords, currentPage, pageSize])

  const summary = useMemo(() => {
    const totalTransactions = filteredRecords.length
    const totalAmount = filteredRecords.reduce((sum, record) => sum + record.total, 0)
    const totalBalance = filteredRecords.reduce((sum, record) => sum + record.balance, 0)
    return {
      totalTransactions,
      totalAmount,
      totalBalance,
    }
  }, [filteredRecords])

  const exportHeaders = [
    'Invoice No',
    'Date',
    partyLabel,
    'Items',
    'Qty',
    'Total',
    'Received',
    'Balance',
    'Status',
    'Payment Mode',
    'State',
    'Notes',
  ]

  const exportRows = useMemo(() => {
    return filteredRecords.map(record => [
      record.invoice,
      formatDate(record.date),
      record.partyName,
      record.itemSummary,
      record.totalQty,
      record.total,
      record.received,
      record.balance,
      record.status,
      record.paymentMode,
      record.state,
      record.note,
    ])
  }, [filteredRecords])

  const handleExportCsv = () => {
    downloadCsv(exportHeaders, exportRows, `${type}-history.csv`)
  }

  const handleExportXlsx = () => {
    exportXlsx(exportHeaders, exportRows, `${type}-history.xlsx`)
  }

  const handleExportPdf = () => {
    if (!tableRef.current) return
    html2pdf()
      .set({ margin: 0.5, filename: `${type}-history.pdf`, html2canvas: { scale: 2 } })
      .from(tableRef.current)
      .save()
  }

  const handlePrint = () => {
    window.print()
  }

  const printInvoice = (record) => {
    if (!record) return
    const formattedBill = formatBillForShare({ ...record, transactionType: isSales ? 'sale' : 'purchase' }, {
      customers: store.customers,
      products: store.products,
      businesses: store.businesses,
      currentUser: store.currentUser,
    })
    printBill(formattedBill)
  }

  const getCurrentTransaction = (id) => (
    (isSales ? store.sales : store.purchases).find(record => record.id === id)
  )

  const setUpdatedSelection = (updated) => {
    const party = isSales ? store.getCustomer(updated.customerId) : store.getCustomer(updated.supplierId)
    const returnTotal = (Array.isArray(updated.returns) ? updated.returns : [])
      .reduce((sum, entry) => sum + toNumber(entry.total), 0)
    const grossReceived = Array.isArray(updated.payments) && updated.payments.length
      ? updated.payments.reduce((sum, payment) => sum + toNumber(payment.amount), 0)
      : updated.received !== undefined
        ? toNumber(updated.received)
        : updated.paymentMode === 'cash' ? toNumber(updated.originalTotal, toNumber(updated.total) + returnTotal) : 0
    const received = Math.max(0, grossReceived - returnTotal)
    const total = toNumber(updated.total)
    const balance = Math.max(0, total - received)
    setSelectedRecord({
      ...selectedRecord,
      ...updated,
      partyName: party?.name || selectedRecord.partyName,
      total,
      returnTotal,
      received,
      balance,
      status: balance > 0 ? 'Pending' : 'Paid',
      totalQty: (updated.items || []).reduce((sum, item) => sum + toNumber(item.qty), 0),
    })
  }

  const updateStockForTransaction = async (changes) => {
    const previousProducts = []
    try {
      for (const [productId, delta] of changes) {
        if (!delta) continue
        const product = store.getProduct(productId)
        if (!product) throw new Error(`Product ${productId} no longer exists.`)
        const nextStock = toNumber(product.stock) + delta
        if (nextStock < 0) throw new Error(`Insufficient stock for ${product.name}. Available: ${product.stock}`)
        previousProducts.push(product)
        await store.updateProduct(productId, { ...product, stock: nextStock })
      }
    } catch (error) {
      for (const product of previousProducts.reverse()) {
        try {
          await store.updateProduct(product.id, product)
        } catch (rollbackError) {
          console.error('Failed to restore product stock after transaction update failure:', rollbackError)
        }
      }
      throw error
    }
    return previousProducts
  }

  const restoreStock = async (previousProducts) => {
    for (const product of [...previousProducts].reverse()) {
      try {
        await store.updateProduct(product.id, product)
      } catch (error) {
        console.error('Failed to restore product stock after transaction save failure:', error)
      }
    }
  }

  const updatePartyBalance = async (record, totalDelta) => {
    if (!totalDelta || record.paymentMode !== 'credit') return
    const partyId = isSales ? record.customerId : record.supplierId
    const party = store.getCustomer(partyId)
    if (!party) return
    await store.updateCustomer(partyId, {
      ...party,
      balance: toNumber(party.balance) + (isSales ? totalDelta : -totalDelta),
    })
  }

  const startEditingRecord = () => {
    setEditItems((selectedRecord.items || []).map(item => ({
      ...item,
      qty: String(item.qty),
      price: String(item.price),
    })))
    setEditingRecord(true)
    setShowReturnEditor(false)
  }

  const saveEditedRecord = async () => {
    const record = getCurrentTransaction(selectedRecord.id)
    if (!record) return
    const existingReturns = Array.isArray(record.returns) ? record.returns : []
    const returnTotal = existingReturns.reduce((sum, entry) => sum + toNumber(entry.total), 0)
    const returnedQtyForItem = (item, index) => existingReturns.reduce((sum, entry) => (
      sum + (entry.items || []).reduce((lineSum, line) => (
        lineSum + ((line.itemIndex === index || (line.itemIndex === undefined && line.productId === item.productId))
          ? toNumber(line.qty)
          : 0)
      ), 0)
    ), 0)

    const updatedItems = editItems.map((item, index) => {
      const qty = Number(item.qty)
      const price = Number(item.price)
      if (!Number.isInteger(qty) || qty <= 0 || !Number.isFinite(price) || price <= 0) {
        throw new Error('Each item needs a whole-number quantity and a price greater than zero.')
      }
      if (qty < returnedQtyForItem(record.items[index], index)) {
        throw new Error('Quantity cannot be lower than the quantity already returned.')
      }
      const baseCents = Math.round(price * 100) * qty
      const taxFactor = record.taxMode === 'inclusive' ? 1 : 1 + toNumber(item.tax) / 100
      const amount = Math.max(0, Math.round(baseCents * taxFactor) - Math.round(toNumber(item.discount) * 100)) / 100
      return { ...item, qty, price, amount }
    })

    const oldItemsTotal = (record.items || []).reduce((sum, item) => sum + toNumber(item.amount), 0)
    const newItemsTotal = updatedItems.reduce((sum, item) => sum + toNumber(item.amount), 0)
    const originalTotal = toNumber(record.originalTotal, toNumber(record.total) + returnTotal)
    const updatedOriginalTotal = originalTotal + newItemsTotal - oldItemsTotal
    if (updatedOriginalTotal < returnTotal) {
      throw new Error('The edited bill total cannot be less than recorded returns.')
    }
    const updatedTotal = Math.max(0, updatedOriginalTotal - returnTotal)
    const stockChanges = new Map()
    updatedItems.forEach((item, index) => {
      const previousQty = toNumber(record.items[index]?.qty)
      const delta = isSales ? previousQty - item.qty : item.qty - previousQty
      stockChanges.set(item.productId, (stockChanges.get(item.productId) || 0) + delta)
    })

    setSavingTransactionChange(true)
    try {
      const previousProducts = await updateStockForTransaction(stockChanges)
      let updated = null
      try {
        const editedAt = new Date().toISOString()
        const updates = {
          items: updatedItems,
          originalTotal: updatedOriginalTotal,
          total: updatedTotal,
          editHistory: [
            ...(Array.isArray(record.editHistory) ? record.editHistory : []),
            {
              date: editedAt,
              previousTotal: toNumber(record.total),
              updatedTotal,
            },
          ],
          lastEditedAt: editedAt,
        }
        updated = isSales
          ? await store.updateSale(record.id, updates)
          : await store.updatePurchase(record.id, updates)
        await updatePartyBalance(record, updatedTotal - toNumber(record.total))
        setUpdatedSelection(updated)
        setEditingRecord(false)
        setMessage({ type: 'success', text: `${isSales ? 'Sale' : 'Purchase'} updated successfully.` })
      } catch (error) {
        if (updated) {
          try {
            if (isSales) await store.updateSale(record.id, record)
            else await store.updatePurchase(record.id, record)
          } catch (rollbackError) {
            console.error('Failed to restore transaction after balance update failure:', rollbackError)
          }
        }
        await restoreStock(previousProducts)
        throw error
      }
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Unable to update transaction.' })
    } finally {
      setSavingTransactionChange(false)
    }
  }

  const saveReturn = async () => {
    const record = getCurrentTransaction(selectedRecord.id)
    if (!record) return
    const existingReturns = Array.isArray(record.returns) ? record.returns : []
    const returnLines = []
    ;(record.items || []).forEach((item, index) => {
      const qty = Number(returnQuantities[index] || 0)
      if (!qty) return
      const alreadyReturned = existingReturns.reduce((sum, entry) => (
        sum + (entry.items || []).reduce((lineSum, line) => (
          lineSum + ((line.itemIndex === index || (line.itemIndex === undefined && line.productId === item.productId))
            ? toNumber(line.qty)
            : 0)
        ), 0)
      ), 0)
      const availableQty = Math.max(0, toNumber(item.qty) - alreadyReturned)
      if (!Number.isInteger(qty) || qty < 0 || qty > availableQty) {
        throw new Error(`Return quantity for ${store.getProduct(item.productId)?.name || 'item'} must be between 0 and ${availableQty}.`)
      }
      const unitAmount = toNumber(item.qty) > 0 ? toNumber(item.amount) / toNumber(item.qty) : toNumber(item.price)
      returnLines.push({
        itemIndex: index,
        productId: item.productId,
        productName: store.getProduct(item.productId)?.name || item.productName || 'Unknown Product',
        qty,
        unit: item.unit || 'pcs',
        price: toNumber(item.price),
        amount: Math.round(unitAmount * qty * 100) / 100,
      })
    })
    if (!returnLines.length) {
      setMessage({ type: 'error', text: 'Enter a return quantity for at least one item.' })
      return
    }

    const changes = new Map()
    returnLines.forEach(line => {
      const direction = isSales ? 1 : -1
      changes.set(line.productId, (changes.get(line.productId) || 0) + direction * line.qty)
    })
    const returnRecord = {
      id: `return-${Date.now()}`,
      date: new Date().toISOString(),
      reason: returnReason.trim(),
      total: returnLines.reduce((sum, line) => sum + line.amount, 0),
      items: returnLines,
    }
    const returns = [...existingReturns, returnRecord]
    const previousReturnTotal = existingReturns.reduce((sum, entry) => sum + toNumber(entry.total), 0)
    const originalTotal = toNumber(record.originalTotal, toNumber(record.total) + previousReturnTotal)
    const newReturnTotal = previousReturnTotal + returnRecord.total
    const updatedTotal = Math.max(0, originalTotal - newReturnTotal)

    setSavingTransactionChange(true)
    try {
      const previousProducts = await updateStockForTransaction(changes)
      let updated = null
      try {
        const updates = { returns, originalTotal, total: updatedTotal }
        updated = isSales
          ? await store.updateSale(record.id, updates)
          : await store.updatePurchase(record.id, updates)
        await updatePartyBalance(record, updatedTotal - toNumber(record.total))
        setUpdatedSelection(updated)
        setReturnQuantities({})
        setReturnReason('')
        setShowReturnEditor(false)
        setMessage({ type: 'success', text: `${isSales ? 'Sale return' : 'Purchase return'} recorded and stock updated.` })
      } catch (error) {
        if (updated) {
          try {
            if (isSales) await store.updateSale(record.id, record)
            else await store.updatePurchase(record.id, record)
          } catch (rollbackError) {
            console.error('Failed to restore transaction after balance update failure:', rollbackError)
          }
        }
        await restoreStock(previousProducts)
        throw error
      }
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Unable to record return.' })
    } finally {
      setSavingTransactionChange(false)
    }
  }

  const toggleSort = (field) => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'))
      return
    }
    setSortField(field)
    setSortDirection('asc')
  }

  const handleDelete = async (record) => {
    // Performs deletion of the given record (record.id expected)
    setDeleteLoading(true)
    try {
      if (isSales) {
        await store.deleteSale(record.id)
      } else {
        await store.deletePurchase(record.id)
      }
      // Close any open detail modal and clear confirm dialog
      setSelectedRecord(null)
      setConfirmDelete(null)

      // notify success and let derived state recalc summaries
      setMessage({ type: 'success', text: 'Transaction deleted successfully.' })
      setTimeout(() => setMessage(null), 2500)
    } catch (err) {
      // Log for debugging and show friendly message
      console.error('Failed to delete record:', err)
      setMessage({ type: 'error', text: err.message || 'Unable to delete transaction. See console for details.' })
      setTimeout(() => setMessage(null), 4000)
    } finally {
      setDeleteLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{title}</h2>
          <p className="text-sm text-gray-500 mt-1">Browse all {isSales ? 'sales' : 'purchase'} records with filtering, sorting, and export.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={isSales ? '/sale/new' : '/purchase/new'}
            className="inline-flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 rounded text-sm font-medium"
          >
            <Download className="w-4 h-4" />
            New {isSales ? 'Sale' : 'Purchase'}
          </Link>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 px-4 py-2 rounded text-sm font-medium"
          >
            <Download className="w-4 h-4" />
            CSV
          </button>
          <button
            type="button"
            onClick={handleExportXlsx}
            className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 px-4 py-2 rounded text-sm font-medium"
          >
            <Download className="w-4 h-4" />
            XLSX
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 px-4 py-2 rounded text-sm font-medium"
          >
            <Download className="w-4 h-4" />
            PDF
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 px-4 py-2 rounded text-sm font-medium"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4">
        <div className="bg-white border rounded-lg p-4 shadow-sm">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search records"
                className="w-full pl-10 pr-3 py-2 border rounded text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
              <input
                type="date"
                value={dateFrom}
                onChange={e => setDateFrom(e.target.value)}
                className="px-3 py-2 border rounded text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <input
                type="date"
                value={dateTo}
                onChange={e => setDateTo(e.target.value)}
                className="px-3 py-2 border rounded text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <select
                value={selectedParty}
                onChange={e => setSelectedParty(e.target.value)}
                className="px-3 py-2 border rounded text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="">All {partyLabel}s</option>
                {partyOptions.map(option => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </select>
              <select
                value={selectedPaymentMode}
                onChange={e => setSelectedPaymentMode(e.target.value)}
                className="px-3 py-2 border rounded text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="">All Payment Modes</option>
                {paymentModes.map(mode => (
                  <option key={mode} value={mode}>
                    {mode}
                  </option>
                ))}
              </select>
              <select
                value={selectedStatus}
                onChange={e => setSelectedStatus(e.target.value)}
                className="px-3 py-2 border rounded text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="">All Statuses</option>
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
          </div>
        </div>

        <div className="bg-white border rounded-lg p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between text-sm text-slate-600">
            <span>Total Transactions</span>
            <strong>{summary.totalTransactions}</strong>
          </div>
          <div className="flex items-center justify-between text-sm text-slate-600">
            <span>Total {isSales ? 'Sales' : 'Purchases'}</span>
            <strong>₹{toNumber(summary.totalAmount).toFixed(2)}</strong>
          </div>
          <div className="flex items-center justify-between text-sm text-slate-600">
            <span>Total Outstanding</span>
            <strong>₹{toNumber(Math.abs(summary.totalBalance)).toFixed(2)}</strong>
          </div>
          <div className="text-xs text-gray-500">Filtered results are shown in the table below.</div>
        </div>
      </div>

      {message && (
        <div className={`rounded-lg p-4 ${message.type === 'error' ? 'bg-red-50 border border-red-200 text-red-700' : 'bg-green-50 border border-green-200 text-green-700'}`}>
          {message.text}
        </div>
      )}

      <DeleteConfirmModal
        isOpen={Boolean(confirmDelete)}
        title={`Delete this ${isSales ? 'sale' : 'purchase'}?`}
        description={`Are you sure you want to delete ${isSales ? 'invoice' : 'purchase'} `}
        itemName={confirmDelete?.invoice}
        confirmText={`Delete ${isSales ? 'sale' : 'purchase'}`}
        loading={deleteLoading}
        error={message?.type === 'error' ? message.text : ''}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => handleDelete(confirmDelete)}
      />

      <div ref={tableRef} className="bg-white border rounded-lg overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-4 py-3 cursor-pointer" onClick={() => toggleSort('invoice')}>
                  Invoice
                  <ArrowUpDown className="inline-block w-3 h-3 ml-1" />
                </th>
                <th className="px-4 py-3 cursor-pointer" onClick={() => toggleSort('date')}>
                  Date
                  <ArrowUpDown className="inline-block w-3 h-3 ml-1" />
                </th>
                <th className="px-4 py-3 cursor-pointer" onClick={() => toggleSort('partyName')}>
                  {partyLabel}
                  <ArrowUpDown className="inline-block w-3 h-3 ml-1" />
                </th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3 cursor-pointer" onClick={() => toggleSort('total')}>
                  Total
                  <ArrowUpDown className="inline-block w-3 h-3 ml-1" />
                </th>
                <th className="px-4 py-3 cursor-pointer" onClick={() => toggleSort('paymentMode')}>
                  Payment
                  <ArrowUpDown className="inline-block w-3 h-3 ml-1" />
                </th>
                <th className="px-4 py-3 cursor-pointer" onClick={() => toggleSort('status')}>
                  Status
                  <ArrowUpDown className="inline-block w-3 h-3 ml-1" />
                </th>
                <th className="px-4 py-3">Balance</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan="9" className="px-4 py-6 text-center text-sm text-gray-500">
                    No {isSales ? 'sales' : 'purchases'} found for the selected filters.
                  </td>
                </tr>
              ) : (
                visibleRows.map(record => (
                  <tr
                    key={record.id}
                    className={`border-t hover:bg-slate-50 cursor-pointer ${record.returnTotal > 0 ? 'bg-rose-50/60' : ''}`}
                    onClick={() => setSelectedRecord(record)}
                  >
                    <td className="px-4 py-3 font-medium">
                      {record.invoice}
                      {record.returnTotal > 0 && <span className="ml-2 rounded-full bg-rose-100 px-2 py-1 text-[10px] font-semibold text-rose-700">Returned</span>}
                      {(record.editHistory || []).length > 0 && <span className="ml-2 rounded-full bg-amber-100 px-2 py-1 text-[10px] font-semibold text-amber-800">Edited</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <div>{formatDate(record.date)}</div>
                      {record.billingTime && <div className="text-xs text-slate-400">{formatTime(record.billingTime)}</div>}
                    </td>
                    <td className="px-4 py-3">{record.partyName}</td>
                    <td className="px-4 py-3 text-slate-600">{record.itemSummary || '-'}</td>
                    <td className="px-4 py-3 text-slate-600">₹{record.total.toFixed(2)}</td>
                    <td className="px-4 py-3 capitalize">{record.paymentMode}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-semibold ${record.status === 'Paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                        {record.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">₹{record.balance.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation()
                          setSelectedRecord(record)
                        }}
                        className="inline-flex items-center gap-1 text-sky-700 hover:text-sky-900"
                      >
                        <Eye className="w-4 h-4" />
                        View
                      </button>
                      <button
                        type="button"
                        onClick={e => { e.stopPropagation(); printInvoice(record) }}
                        className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 ml-2"
                      >
                        <Printer className="w-4 h-4" />
                        Print
                      </button>
                      <button
                        type="button"
                        onClick={e => { e.stopPropagation(); setShareRecord(record) }}
                        className="inline-flex items-center gap-1 text-sky-700 hover:text-sky-900 ml-2"
                        aria-label={`Share ${isSales ? 'sale' : 'purchase'} ${record.invoice}`}
                        title={`Share ${isSales ? 'sale' : 'purchase'} details`}
                      >
                        <Share2 className="w-4 h-4" />
                        Share
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <span>Showing</span>
          <strong>{visibleRows.length}</strong>
          <span>of</span>
          <strong>{filteredRecords.length}</strong>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <select
            value={pageSize}
            onChange={e => setPageSize(Number(e.target.value))}
            className="px-3 py-2 border rounded text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            {PAGE_SIZES.map(size => (
              <option key={size} value={size}>
                {size} per page
              </option>
            ))}
          </select>
          <div className="inline-flex items-center gap-1">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="px-3 py-2 border rounded disabled:opacity-50"
            >
              Prev
            </button>
            <span className="px-2">
              {currentPage} / {pageCount}
            </span>
            <button
              onClick={() => setCurrentPage(Math.min(pageCount, currentPage + 1))}
              disabled={currentPage === pageCount}
              className="px-3 py-2 border rounded disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {selectedRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-4xl bg-white rounded-lg shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">{title} Details</h3>
                <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
                  <span>{selectedRecord.invoice}</span>
                  {toNumber(selectedRecord.returnTotal) > 0 && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700">Returned</span>}
                  {(selectedRecord.editHistory || []).length > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Edited</span>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRecord(null)
                    setEditingRecord(false)
                    setShowReturnEditor(false)
                  }}
                  className="inline-flex items-center justify-center rounded-full p-2 text-slate-500 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
                {!editingRecord && !showReturnEditor && (
                  <>
                    <button
                      type="button"
                      onClick={startEditingRecord}
                      className="inline-flex items-center gap-2 bg-amber-50 text-amber-800 px-3 py-2 rounded text-sm font-medium hover:bg-amber-100"
                    >
                      <Edit className="w-4 h-4" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowReturnEditor(true)
                        setEditingRecord(false)
                        setReturnQuantities({})
                      }}
                      className="inline-flex items-center gap-2 bg-rose-50 text-rose-700 px-3 py-2 rounded text-sm font-medium hover:bg-rose-100"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Return Items
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => printInvoice(selectedRecord)}
                  className="inline-flex items-center gap-2 bg-slate-100 text-slate-700 px-3 py-2 rounded text-sm font-medium hover:bg-slate-200"
                >
                  <Printer className="w-4 h-4" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(selectedRecord)}
                  className="inline-flex items-center gap-2 bg-red-50 text-red-700 px-3 py-2 rounded text-sm font-medium hover:bg-red-100"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 p-5">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm text-slate-600">
                  <div>
                    <div className="font-semibold text-slate-800">Invoice</div>
                    <div>{selectedRecord.invoice}</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800">Date</div>
                    <div>{formatDate(selectedRecord.date)}</div>
                    {selectedRecord.billingTime && (
                      <div className="text-xs text-slate-500">Billing time: {formatTime(selectedRecord.billingTime)}</div>
                    )}
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800">{partyLabel}</div>
                    <div>{selectedRecord.partyName}</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800">Payment Mode</div>
                    <div className="capitalize">{selectedRecord.paymentMode}</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800">Status</div>
                    <div>{selectedRecord.status}</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800">Balance</div>
                    <div>₹{selectedRecord.balance.toFixed(2)}</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800">State</div>
                    <div>{selectedRecord.state}</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800">Total Qty</div>
                    <div>{selectedRecord.totalQty}</div>
                  </div>
                </div>
                <div>
                  <div className="font-semibold text-slate-800 text-sm">Notes</div>
                  <p className="text-sm text-slate-600">{selectedRecord.note || '-'}</p>
                </div>
                <div>
                  <div className="font-semibold text-slate-800 text-sm mb-2">Items</div>
                  <div className="space-y-2">
                    {Array.isArray(selectedRecord.items) && selectedRecord.items.length > 0 ? (
                      selectedRecord.items.map((item, index) => {
                        const product = store.getProduct(item.productId)
                        const returnedQty = (selectedRecord.returns || []).reduce((sum, entry) => (
                          sum + (entry.items || []).reduce((lineSum, line) => (
                            lineSum + ((line.itemIndex === index || (line.itemIndex === undefined && line.productId === item.productId))
                              ? toNumber(line.qty)
                              : 0)
                          ), 0)
                        ), 0)
                        return (
                          <div key={index} className="grid grid-cols-[1fr_110px_110px] gap-3 rounded-lg border p-3 text-sm">
                            <div>
                              <div className="font-medium">{product?.name || item.productId}</div>
                              <div className="text-slate-500">{item.unit || 'pcs'} · ₹{toNumber(item.price).toFixed(2)} each</div>
                              {returnedQty > 0 && <div className="mt-1 text-xs font-medium text-rose-700">Returned: {returnedQty} of {toNumber(item.qty)}</div>}
                              {editingRecord && (
                                <div className="mt-3 grid grid-cols-2 gap-2">
                                  <label className="text-xs text-slate-600">Quantity
                                    <input
                                      type="number"
                                      min={Math.max(1, returnedQty)}
                                      step="1"
                                      value={editItems[index]?.qty ?? item.qty}
                                      onChange={event => setEditItems(rows => rows.map((row, rowIndex) => rowIndex === index ? { ...row, qty: event.target.value } : row))}
                                      className="mt-1 w-full rounded border px-2 py-1 text-sm text-slate-900"
                                    />
                                  </label>
                                  <label className="text-xs text-slate-600">Unit price
                                    <input
                                      type="number"
                                      min="0.01"
                                      step="0.01"
                                      value={editItems[index]?.price ?? item.price}
                                      onChange={event => setEditItems(rows => rows.map((row, rowIndex) => rowIndex === index ? { ...row, price: event.target.value } : row))}
                                      className="mt-1 w-full rounded border px-2 py-1 text-sm text-slate-900"
                                    />
                                  </label>
                                </div>
                              )}
                              {showReturnEditor && (
                                <label className="mt-3 block text-xs text-rose-700">
                                  Return quantity (up to {Math.max(0, toNumber(item.qty) - returnedQty)})
                                  <input
                                    type="number"
                                    min="0"
                                    max={Math.max(0, toNumber(item.qty) - returnedQty)}
                                    step="1"
                                    value={returnQuantities[index] || ''}
                                    onChange={event => setReturnQuantities(current => ({ ...current, [index]: event.target.value }))}
                                    className="mt-1 w-full rounded border border-rose-200 px-2 py-1 text-sm text-slate-900"
                                  />
                                </label>
                              )}
                            </div>
                            <div className="text-right">
                              <div className="font-semibold">Qty</div>
                              <div>{editingRecord ? (editItems[index]?.qty ?? item.qty) : toNumber(item.qty)}</div>
                            </div>
                            <div className="text-right">
                              <div className="font-semibold">Amount</div>
                              <div>₹{toNumber(item.amount).toFixed(2)}</div>
                            </div>
                          </div>
                        )
                      })
                    ) : (
                      <p className="text-sm text-slate-500">No items recorded.</p>
                    )}
                  </div>
                </div>

                {Array.isArray(selectedRecord.returns) && selectedRecord.returns.length > 0 && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <div className="font-semibold text-rose-800 text-sm">Return History</div>
                      <div className="text-xs font-semibold text-rose-700">Credit: ₹{toNumber(selectedRecord.returnTotal).toFixed(2)}</div>
                    </div>
                    <div className="space-y-2">
                      {selectedRecord.returns.map(entry => (
                        <div key={entry.id} className="rounded border border-rose-200 bg-white p-2 text-sm">
                          <div className="mb-1 flex justify-between text-xs text-rose-700">
                            <span>{formatDate(entry.date)}{entry.reason ? ` · ${entry.reason}` : ''}</span>
                            <strong>-₹{toNumber(entry.total).toFixed(2)}</strong>
                          </div>
                          {(entry.items || []).map((line, index) => (
                            <div key={`${entry.id}-${index}`} className="flex justify-between text-rose-800">
                              <span>{line.productName || store.getProduct(line.productId)?.name || 'Item'} × {toNumber(line.qty)} <span className="font-semibold">RETURN</span></span>
                              <span>-₹{toNumber(line.amount).toFixed(2)}</span>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {editingRecord && (
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setEditingRecord(false)} className="rounded border px-3 py-2 text-sm">Cancel</button>
                    <button type="button" onClick={() => saveEditedRecord().catch(error => setMessage({ type: 'error', text: error.message }))} disabled={savingTransactionChange} className="rounded bg-amber-600 px-3 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50">
                      {savingTransactionChange ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                )}

                {showReturnEditor && (
                  <div className="space-y-3 rounded-lg border border-rose-200 bg-rose-50 p-3">
                    <label className="block text-sm font-medium text-rose-800">
                      Return note (optional)
                      <input
                        type="text"
                        value={returnReason}
                        onChange={event => setReturnReason(event.target.value)}
                        className="mt-1 w-full rounded border border-rose-200 bg-white px-3 py-2 text-sm text-slate-900"
                        placeholder="Reason for return"
                      />
                    </label>
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => setShowReturnEditor(false)} className="rounded border border-rose-200 bg-white px-3 py-2 text-sm">Cancel</button>
                      <button type="button" onClick={() => saveReturn().catch(error => setMessage({ type: 'error', text: error.message }))} disabled={savingTransactionChange} className="inline-flex items-center gap-2 rounded bg-rose-700 px-3 py-2 text-sm font-medium text-white hover:bg-rose-800 disabled:opacity-50">
                        <RotateCcw className="h-4 w-4" />
                        {savingTransactionChange ? 'Saving...' : 'Record Return'}
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <div className="font-semibold text-slate-800 text-sm mb-2">Payment History</div>
                  <div className="text-sm">
                    {Array.isArray(selectedRecord.payments) && selectedRecord.payments.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="min-w-full text-sm">
                          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-600">
                            <tr>
                              <th className="px-3 py-2">Date</th>
                              <th className="px-3 py-2">Method</th>
                              <th className="px-3 py-2 text-right">Amount</th>
                              <th className="px-3 py-2">Notes</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedRecord.payments.map((p, idx) => (
                              <tr key={p.id || idx} className="border-t">
                                <td className="px-3 py-2">{formatDate(p.date)}</td>
                                <td className="px-3 py-2">{p.method}</td>
                                <td className="px-3 py-2 text-right">₹{toNumber(p.amount).toFixed(2)}</td>
                                <td className="px-3 py-2">{p.notes || '-'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">No payments recorded.</p>
                    )}
                  </div>
                </div>

              </div>
              <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
                <div className="flex justify-between text-slate-700">
                  <span>Total Amount</span>
                  <strong>₹{selectedRecord.total.toFixed(2)}</strong>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Received</span>
                  <strong>₹{selectedRecord.received.toFixed(2)}</strong>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Balance</span>
                  <strong>₹{selectedRecord.balance.toFixed(2)}</strong>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>Payment Method</span>
                  <strong className="capitalize">{selectedRecord.paymentMode}</strong>
                </div>
                <div className="flex flex-col items-center gap-2">
                  {/* Receive Payment button: only show when balance > 0 */}
                  {selectedRecord.balance > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        // Prefill payment modal defaults from selected record then show it
                        setPaymentAmount(String(selectedRecord.balance))
                        setPaymentMethod(selectedRecord.paymentMode || 'cash')
                        setPaymentDate(new Date().toISOString().split('T')[0])
                        setPaymentNotes('')
                        setShowPaymentModal(true)
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 rounded bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                    >
                      Receive Payment
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setConfirmDelete(selectedRecord)}
                    disabled={deleteLoading}
                    className="w-full inline-flex items-center justify-center gap-2 rounded bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete Record
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Payment Modal */}
          {showPaymentModal && (
            <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/40 p-4">
              <div className="w-full max-w-md bg-white rounded-lg shadow-xl overflow-hidden">
                <div className="flex items-center justify-between border-b px-5 py-4">
                  <h4 className="text-lg font-semibold">Receive Payment</h4>
                  <button onClick={() => setShowPaymentModal(false)} className="text-slate-500 hover:bg-slate-100 rounded-full p-2">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-5 space-y-3">
                  <div className="text-sm">
                    <div className="font-semibold">Invoice Number</div>
                    <div className="text-slate-700">{selectedRecord.invoice}</div>
                  </div>
                  <div className="text-sm">
                    <div className="font-semibold">Remaining Balance</div>
                    <div className="text-slate-700">₹{selectedRecord.balance.toFixed(2)}</div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Amount Received</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={paymentAmount}
                      onChange={e => setPaymentAmount(e.target.value)}
                      className="w-full px-3 py-2 border rounded text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Payment Method</label>
                    <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} className="w-full px-3 py-2 border rounded text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500">
                      <option value="cash">Cash</option>
                      <option value="bank">Bank Transfer</option>
                      <option value="upi">UPI</option>
                      <option value="card">Credit Card</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Payment Date</label>
                    <input type="date" value={paymentDate} onChange={e => setPaymentDate(e.target.value)} className="w-full px-3 py-2 border rounded text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Notes (optional)</label>
                    <input type="text" value={paymentNotes} onChange={e => setPaymentNotes(e.target.value)} className="w-full px-3 py-2 border rounded text-sm" />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button onClick={() => setShowPaymentModal(false)} className="px-4 py-2 border rounded text-sm">Cancel</button>
                    <button
                      onClick={async () => {
                        // If user didn't change the amount, default to remaining balance
                        const amt = paymentAmount === '' ? toNumber(selectedRecord.balance) : parseFloat(paymentAmount)
                        if (!amt || amt <= 0) {
                          setMessage({ type: 'error', text: 'Please enter a valid amount' })
                          return
                        }
                        // Cap to remaining balance
                        const remaining = toNumber(selectedRecord.balance)
                        if (amt > remaining) {
                          setMessage({ type: 'error', text: 'Amount cannot exceed remaining balance' })
                          return
                        }

                        setPaymentSaving(true)
                        try {
                          // Build a payment entry and append to payments array
                          const newPayment = {
                            id: `pay${Date.now()}`,
                            date: paymentDate,
                            amount: amt,
                            method: paymentMethod || 'cash',
                            notes: paymentNotes || '',
                          }
                          const existingPayments = Array.isArray(selectedRecord.payments) ? selectedRecord.payments : (Array.isArray(selectedRecord.payments) ? selectedRecord.payments : [])
                          const updatedPayments = [...existingPayments, newPayment]

                          const totalReceived = Math.max(0, updatedPayments.reduce((s, p) => s + toNumber(p.amount), 0) - toNumber(selectedRecord.returnTotal))
                          const newBalance = Math.max(0, (selectedRecord.total || 0) - totalReceived)
                          const updates = {
                            payments: updatedPayments,
                            status: newBalance === 0 ? 'Paid' : 'Pending',
                          }

                          const updatedSale = isSales
                            ? await store.updateSale(selectedRecord.id, updates)
                            : await store.updatePurchase(selectedRecord.id, updates)

                          // Update the party's credit balance when recording a payment.
                          if (selectedRecord.customerId && selectedRecord.paymentMode === 'credit') {
                            try {
                              const customer = store.getCustomer(selectedRecord.customerId)
                              if (customer) {
                                await store.updateCustomer(customer.id, { ...customer, balance: toNumber(customer.balance) - amt })
                              }
                            } catch (custErr) {
                              console.error('Failed updating customer balance after payment:', custErr)
                            }
                          } else if (selectedRecord.supplierId && selectedRecord.paymentMode === 'credit') {
                            const supplier = store.getCustomer(selectedRecord.supplierId)
                            if (supplier) {
                              await store.updateCustomer(supplier.id, { ...supplier, balance: toNumber(supplier.balance) + amt })
                            }
                          }

                          // Merge returned sale and ensure derived fields are present for immediate UI update
                          const merged = {
                            ...selectedRecord,
                            ...updatedSale,
                            payments: updatedPayments,
                            received: totalReceived,
                            balance: newBalance,
                            status: updates.status,
                          }

                          setSelectedRecord(merged)
                          setShowPaymentModal(false)
                          setMessage({ type: 'success', text: 'Payment recorded successfully.' })
                          setTimeout(() => setMessage(null), 2500)
                        } catch (err) {
                          // Log full error for debugging
                          console.error('Error saving payment:', err)
                          setMessage({ type: 'error', text: err.message || 'Unable to record payment. See console for details.' })
                        } finally {
                          setPaymentSaving(false)
                        }
                      }}
                      disabled={paymentSaving}
                      className="px-4 py-2 bg-emerald-600 text-white rounded text-sm hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {paymentSaving ? 'Saving...' : 'Save Payment'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      )}

      {shareRecord && (
        <BillShareModal
          isOpen
          onClose={() => setShareRecord(null)}
          sale={shareRecord}
          transactionType={isSales ? 'sales' : 'purchases'}
          storeData={{
            products: store.products,
            customers: store.customers,
            businesses: store.businesses,
            currentUser: store.currentUser,
          }}
        />
      )}
    </div>
  )
}
