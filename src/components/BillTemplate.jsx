import React from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { toNumber } from '../utils/math'
import { createUpiPaymentUrl } from '../utils/upi'

function formatCurrency(value) {
  return `Rs. ${toNumber(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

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

export default function BillTemplate({ sale, customer, items, business }) {
  const isPurchase = sale.transactionType === 'purchase' || Boolean(sale.supplierId && !sale.customerId)
  const partyLabel = isPurchase ? 'Supplier' : 'Customer'
  const subtotal = items.reduce((sum, item) => sum + toNumber(item.amount), 0)
  const totalTax = items.reduce((sum, item) => sum + toNumber(item.tax), 0)
  const returns = Array.isArray(sale.returns) ? sale.returns : []
  const returnTotal = returns.reduce((sum, entry) => sum + toNumber(entry.total), 0)
  const charges = [
    { name: 'Mechanic charge', amount: toNumber(sale.mechanicCharge) },
    { name: 'Labour charge', amount: toNumber(sale.labourCharge) },
    { name: 'Installation charge', amount: toNumber(sale.installationCharge) },
    { name: 'Service charge', amount: toNumber(sale.serviceCharge) },
    { name: 'Other charges', amount: toNumber(sale.otherCharges) },
    ...(Array.isArray(sale.customCharges) ? sale.customCharges : []).map(charge => ({
      name: charge.name,
      amount: toNumber(charge.amount),
    })),
  ].filter(charge => charge.name && charge.amount > 0)
  const chargeTotal = charges.reduce((sum, charge) => sum + charge.amount, 0)
  const originalTotal = toNumber(sale.originalTotal, toNumber(sale.total) + returnTotal)
  const roundOff = originalTotal - subtotal - chargeTotal
  const receivedBeforeReturns = Array.isArray(sale.payments) && sale.payments.length
    ? sale.payments.reduce((sum, payment) => sum + toNumber(payment.amount), 0)
    : sale.received !== undefined
      ? toNumber(sale.received)
      : sale.paymentMode === 'cash' ? originalTotal : 0
  const received = Math.max(0, receivedBeforeReturns - returnTotal)
  const balance = Math.max(0, toNumber(sale.total) - received)
  const upiPaymentUrl = createUpiPaymentUrl(sale, business)

  return (
    <article className="bill-template w-full max-w-3xl mx-auto">
      <header className="bill-header">
        <div className="bill-brand">
          {business?.logoUrl ? (
            <img src={business.logoUrl} alt="Business logo" className="bill-logo" />
          ) : (
            <span className="bill-logo-fallback">{(business?.name || 'B').charAt(0).toUpperCase()}</span>
          )}
          <div className="bill-business">
            <h1>{business?.name || 'Your Business'}</h1>
            {business?.address && <p>{business.address}</p>}
            <div className="bill-business-meta">
              {business?.phone && <span>Phone: {business.phone}</span>}
              {business?.gst && <span>GSTIN: {business.gst}</span>}
            </div>
          </div>
        </div>
        <div className="bill-document">
          <span className="bill-document-type">{isPurchase ? 'PURCHASE RECEIPT' : 'TAX INVOICE'}</span>
          <strong>{sale.id}</strong>
          <span>{formatDate(sale.date)}</span>
        </div>
      </header>

      <section className="bill-parties">
        <div className="bill-party-card">
          <span className="bill-section-label">BILLED {isPurchase ? 'FROM' : 'TO'}</span>
          <strong>{customer?.name || 'N/A'}</strong>
          {customer?.phone && <span>{customer.phone}</span>}
          {customer?.address && <span>{customer.address}</span>}
        </div>
        <div className="bill-meta-card">
          <span className="bill-section-label">TRANSACTION DETAILS</span>
          <div><span>{isPurchase ? 'Purchase no.' : 'Invoice no.'}</span><strong>{sale.id}</strong></div>
          <div><span>Date</span><strong>{formatDate(sale.date)}</strong></div>
          {sale.billingTime && <div><span>Billing time</span><strong>{formatTime(sale.billingTime)}</strong></div>}
          {sale.lastEditedAt && <div><span>Updated bill</span><strong>{formatDate(sale.lastEditedAt)}</strong></div>}
          {returnTotal > 0 && <div><span>Returns recorded</span><strong>{returns.length}</strong></div>}
          <div><span>Payment mode</span><strong className="capitalize">{sale.paymentMode || 'Cash'}</strong></div>
        </div>
      </section>

      <div className="bill-items-wrap">
        <table className="bill-items">
          <thead>
            <tr>
              <th className="bill-col-number">#</th>
              <th>Item description</th>
              <th className="bill-align-right">Qty</th>
              <th className="bill-align-right">Unit price</th>
              <th className="bill-align-right">Discount</th>
              <th className="bill-align-right">Tax</th>
              <th className="bill-align-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={`${item.productId || item.productName}-${index}`}>
                <td className="bill-col-number">{String(index + 1).padStart(2, '0')}</td>
                <td className="bill-item-name">{item.productName || 'Item'}</td>
                <td className="bill-align-right">{toNumber(item.qty).toLocaleString('en-IN', { maximumFractionDigits: 2 })} {item.unit || 'pcs'}</td>
                <td className="bill-align-right">{formatCurrency(item.price)}</td>
                <td className="bill-align-right">{formatCurrency(item.discount)}</td>
                <td className="bill-align-right">{formatCurrency(item.tax)}</td>
                <td className="bill-align-right bill-amount">{formatCurrency(item.amount)}</td>
              </tr>
            ))}
            {returns.flatMap(entry => (entry.items || []).map((item, index) => (
              <tr key={`${entry.id}-return-${index}`} className="bill-return-row">
                <td className="bill-col-number">R{index + 1}</td>
                <td className="bill-item-name">
                  {item.productName || 'Item'} <span className="bill-return-label">RETURN</span>
                  {entry.reason && <div>{entry.reason}</div>}
                </td>
                <td className="bill-align-right">-{toNumber(item.qty).toLocaleString('en-IN', { maximumFractionDigits: 2 })} {item.unit || 'pcs'}</td>
                <td className="bill-align-right">{formatCurrency(item.price)}</td>
                <td className="bill-align-right">-</td>
                <td className="bill-align-right">-</td>
                <td className="bill-align-right bill-amount">-{formatCurrency(item.amount)}</td>
              </tr>
            )))}
          </tbody>
        </table>
      </div>

      <section className="bill-totals">
        <div className="bill-payment-note">
          <span className="bill-section-label">PAYMENT</span>
          <strong>{received >= toNumber(sale.total) ? 'Paid in full' : 'Payment pending'}</strong>
          <span>Received: {formatCurrency(received)}</span>
          <span>Balance: {formatCurrency(balance)}</span>
        </div>
        <div className="bill-summary">
          <div><span>Items subtotal</span><strong>{formatCurrency(subtotal)}</strong></div>
          <div><span>GST included in item amounts</span><strong>{formatCurrency(totalTax)}</strong></div>
          {charges.map((charge, index) => (
            <div key={`${charge.name}-${index}`}><span>{charge.name}</span><strong>{formatCurrency(charge.amount)}</strong></div>
          ))}
          {returnTotal > 0 && <div className="bill-return-total"><span>Returns / credit</span><strong>-{formatCurrency(returnTotal)}</strong></div>}
          {Math.abs(roundOff) >= 0.01 && (
            <div><span>Rounding adjustment</span><strong>{formatCurrency(roundOff)}</strong></div>
          )}
          <div className="bill-grand-total">
            <span>{isPurchase ? 'Total purchase amount' : 'Total amount due'}</span>
            <strong>{formatCurrency(sale.total)}</strong>
          </div>
        </div>
      </section>

      {Array.isArray(sale.payments) && sale.payments.length > 0 && (
        <section className="bill-payment-history">
          <span className="bill-section-label">PAYMENT HISTORY</span>
          <table>
            <thead>
              <tr><th>Date</th><th>Method</th><th>Notes</th><th className="bill-align-right">Amount</th></tr>
            </thead>
            <tbody>
              {sale.payments.map((payment, index) => (
                <tr key={`${payment.date}-${index}`}>
                  <td>{formatDate(payment.date)}</td>
                  <td className="capitalize">{payment.method || '-'}</td>
                  <td>{payment.notes || '-'}</td>
                  <td className="bill-align-right">{formatCurrency(payment.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {upiPaymentUrl && (
        <section className="bill-payment-qr">
          <div className="bill-payment-qr-code">
            <QRCodeSVG value={upiPaymentUrl} size={144} level="M" includeMargin title="UPI payment QR code" />
          </div>
          <div className="bill-payment-qr-info">
            <span className="bill-section-label">SCAN TO PAY</span>
            <strong>{formatCurrency(balance)}</strong>
            <span>UPI ID: {business.upiId}</span>
            <span>Payee: {business.upiPayeeName || business.name || 'Business'}</span>
          </div>
        </section>
      )}

      <footer className="bill-footer">
        <strong>Thank you for your business</strong>
        <span>This is an electronically generated document.</span>
      </footer>
    </article>
  )
}
