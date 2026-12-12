import React, { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Download, Printer, ArrowLeft } from 'lucide-react'
import BillTemplate from '../components/BillTemplate'
import { retrieveBillFromToken, printBill, formatBillForShare, getBusinessDetails } from '../utils/billShare'

function getDocumentNumber(id, isPurchase) {
  const prefix = isPurchase ? 'PUR-' : 'INV-'
  const value = String(id || '')
  return value.toUpperCase().startsWith(prefix) ? value : `${prefix}${value}`
}

export default function BillView() {
  const { token } = useParams()
  const [bill, setBill] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    try {
      const billData = retrieveBillFromToken(token)
      if (!billData) {
        setError('Bill not found or link expired')
      } else {
        setBill(billData)
      }
    } catch (err) {
      setError('Failed to load bill')
    } finally {
      setLoading(false)
    }
  }, [token])

  const handlePrint = () => {
    if (bill) {
      printBill(formatBillForShare(bill, bill.storeData))
    }
  }

  const handleDownloadPDF = handlePrint

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-b-2 border-teal-600"></div>
          <p className="text-gray-600">Loading bill...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <p className="mb-4 font-semibold text-red-600">{error}</p>
          <Link to="/" className="inline-flex items-center gap-2 rounded bg-teal-700 px-4 py-2 text-white hover:bg-teal-800">
            <ArrowLeft className="h-4 w-4" />
            Go to Home
          </Link>
        </div>
      </div>
    )
  }

  if (!bill) return null

  const isPurchase = Boolean(bill.supplierId && !bill.customerId)
  const documentNumber = getDocumentNumber(bill.id, isPurchase)
  const partyId = isPurchase ? bill.supplierId : bill.customerId
  const customers = Array.isArray(bill.storeData?.customers) ? bill.storeData.customers : []
  const products = Array.isArray(bill.storeData?.products) ? bill.storeData.products : []
  const customer = customers.find(entry => entry.id === partyId)
  const business = getBusinessDetails(bill.storeData || {})
  const items = (Array.isArray(bill.items) ? bill.items : []).map(item => ({
    ...item,
    productName: products.find(product => product.id === item.productId)?.name || 'Unknown',
  }))

  return (
    <div className="min-h-screen bg-gray-50 print:bg-white">
      <div className="sticky top-0 z-40 border-b bg-white print:hidden">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <Link to="/" className="inline-flex items-center gap-2 text-teal-700 hover:text-teal-800">
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-2 rounded bg-teal-700 px-4 py-2 font-medium text-white transition hover:bg-teal-800"
            >
              <Printer className="h-4 w-4" />
              Print
            </button>
            <button
              onClick={handleDownloadPDF}
              className="inline-flex items-center gap-2 rounded bg-teal-700 px-4 py-2 font-medium text-white transition hover:bg-teal-800"
            >
              <Download className="h-4 w-4" />
              Download
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center py-8 print:py-0">
        <BillTemplate sale={{ ...bill, id: documentNumber }} customer={customer} items={items} business={business} />
      </div>
    </div>
  )
}
