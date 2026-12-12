import { toNumber } from './math'
import html2pdf from 'html2pdf.js'
import html2canvas from 'html2canvas'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QRCodeSVG } from 'qrcode.react'
import { createUpiPaymentUrl } from './upi'

function getDocumentNumber(id, isPurchase) {
  const prefix = isPurchase ? 'PUR-' : 'INV-'
  const value = String(id || '')
  return value.toUpperCase().startsWith(prefix) ? value : `${prefix}${value}`
}

/**
 * Generate a unique bill URL token
 */
export function generateBillToken(saleId) {
  return `bill_${saleId}_${Date.now()}`
}

/**
 * Store bill in localStorage for URL access
 */
export function storeBillForSharing(bill, storeData) {
  const token = generateBillToken(bill.id)
  const billData = {
    ...bill,
    storeData, // Store product names, customer info, etc.
    sharedAt: new Date().toISOString(),
  }
  localStorage.setItem(`bill_${token}`, JSON.stringify(billData))
  return token
}

/**
 * Retrieve bill from localStorage using token
 */
export function retrieveBillFromToken(token) {
  const billData = localStorage.getItem(`bill_${token}`)
  return billData ? JSON.parse(billData) : null
}

export function getBusinessLogoUrl(business, currentUser) {
  const logoUrl = business?.logoUrl || currentUser?.logoUrl || ''
  const isImageDataUrl = /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/]+=*$/i.test(logoUrl)
  if (isImageDataUrl) return logoUrl

  try {
    const parsedUrl = new URL(logoUrl)
    return parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:' ? parsedUrl.href : ''
  } catch {
    return ''
  }
}

export function getBusinessDetails(storeData = {}) {
  const storedBusiness = storeData.businesses?.[0] || {}
  const currentUser = storeData.currentUser || {}
  return {
    ...storedBusiness,
    name: storedBusiness.name || currentUser.businessName,
    address: storedBusiness.address || currentUser.businessAddress,
    phone: storedBusiness.phone || currentUser.phone,
    gst: storedBusiness.gst || currentUser.gstNumber,
    upiId: storedBusiness.upiId || currentUser.upiId || '',
    upiPayeeName: storedBusiness.upiPayeeName || currentUser.upiPayeeName || '',
    logoUrl: getBusinessLogoUrl(storedBusiness, currentUser),
  }
}

/**
 * Generate shareable bill URL
 */
export function generateBillShareURL(sale, storeData) {
  const bill = typeof sale === 'object' && sale !== null ? sale : { id: sale }
  const token = storeBillForSharing(bill, storeData)
  const baseURL = window.location.origin
  return `${baseURL}/bill/${token}`
}

/**
 * Format bill for printing/sharing
 */
export function formatBillForShare(sale, storeData) {
  const isPurchase = sale.transactionType === 'purchase' || Boolean(sale.supplierId && !sale.customerId)
  const partyId = isPurchase ? sale.supplierId : sale.customerId
  const customers = Array.isArray(storeData?.customers) ? storeData.customers : []
  const products = Array.isArray(storeData?.products) ? storeData.products : []
  const customer = customers.find(c => c.id === partyId)
  const business = getBusinessDetails(storeData || {})

  const items = (Array.isArray(sale.items) ? sale.items : []).map(item => {
    const product = products.find(p => p.id === item.productId)
    return {
      ...item,
      productName: product?.name || 'Unknown Product',
      productCode: product?.code || '-',
    }
  })
  const returns = (Array.isArray(sale.returns) ? sale.returns : []).map(entry => ({
    ...entry,
    items: (Array.isArray(entry.items) ? entry.items : []).map(item => {
      const product = products.find(p => p.id === item.productId)
      return {
        ...item,
        productName: item.productName || product?.name || 'Unknown Product',
      }
    }),
  }))
  const returnTotal = returns.reduce((sum, entry) => sum + toNumber(entry.total), 0)

  const subtotal = items.reduce((sum, item) => sum + toNumber(item.amount), 0)
  const totalTax = items.reduce((sum, item) => sum + toNumber(item.tax), 0)
  const mechanicCharge = toNumber(sale.mechanicCharge || 0)
  const labourCharge = toNumber(sale.labourCharge || 0)
  const installationCharge = toNumber(sale.installationCharge || 0)
  const serviceCharge = toNumber(sale.serviceCharge || 0)
  const otherCharges = toNumber(sale.otherCharges || 0)
  const customCharges = Array.isArray(sale.customCharges) ? sale.customCharges : []
  const totalService = mechanicCharge + labourCharge + installationCharge + serviceCharge + otherCharges
    + customCharges.reduce((sum, charge) => sum + toNumber(charge.amount), 0)
  const total = toNumber(sale.total)
  const originalTotal = toNumber(sale.originalTotal, total + returnTotal)
  const receivedBeforeReturns = Array.isArray(sale.payments) && sale.payments.length
    ? sale.payments.reduce((sum, payment) => sum + toNumber(payment.amount), 0)
    : sale.received !== undefined
      ? toNumber(sale.received)
      : sale.paymentMode === 'cash' ? originalTotal : 0
  const received = Math.max(0, receivedBeforeReturns - returnTotal)
  const balance = Math.max(0, total - received)

  return {
    ...sale,
    items,
    returns,
    returnTotal,
    originalTotal,
    customer,
    transactionType: isPurchase ? 'purchase' : 'sale',
    partyLabel: isPurchase ? 'Supplier' : 'Customer',
    business,
    subtotal,
    totalTax,
    mechanicCharge,
    labourCharge,
    installationCharge,
    serviceCharge,
    otherCharges,
    customCharges,
    totalService,
    total,
    received,
    balance,
  }
}

/**
 * Generate HTML for bill printing
 */
export function generateBillHTML(formattedBill) {
  const {
    business = {},
    customer,
    items = [],
    subtotal,
    totalTax,
    payments = [],
    returns = [],
    returnTotal,
    mechanicCharge,
    labourCharge,
    installationCharge,
    serviceCharge,
    otherCharges,
    customCharges = [],
    total,
    received,
    balance,
    paymentMode,
    date,
    billingTime,
    lastEditedAt,
    originalTotal: rawOriginalTotal,
    id,
    transactionType,
  } = formattedBill
  const billReturnTotal = toNumber(returnTotal, returns.reduce((sum, entry) => sum + toNumber(entry.total), 0))
  const billOriginalTotal = toNumber(rawOriginalTotal, toNumber(total) + billReturnTotal)
  const isPurchase = transactionType === 'purchase'
  const documentNumber = getDocumentNumber(id, isPurchase)
  const upiPaymentUrl = createUpiPaymentUrl(formattedBill, business)
  const upiQrMarkup = upiPaymentUrl
    ? renderToStaticMarkup(React.createElement(QRCodeSVG, {
      value: upiPaymentUrl,
      size: 144,
      level: 'M',
      includeMargin: true,
    }))
    : ''

  const formatCurrency = val => `Rs. ${toNumber(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const formatDate = dateStr => dateStr ? new Date(dateStr).toLocaleDateString('en-GB') : '-'
  const formatTime = dateStr => {
    const parsedDate = new Date(dateStr)
    return Number.isNaN(parsedDate.getTime())
      ? ''
      : parsedDate.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  }
  const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])
  const charges = [
    { name: 'Mechanic charge', amount: mechanicCharge },
    { name: 'Labour charge', amount: labourCharge },
    { name: 'Installation charge', amount: installationCharge },
    { name: 'Service charge', amount: serviceCharge },
    { name: 'Other charges', amount: otherCharges },
    ...customCharges.map(charge => ({ name: charge.name, amount: toNumber(charge.amount) })),
  ].filter(charge => charge.name && toNumber(charge.amount) > 0)
  const roundOff = billOriginalTotal - toNumber(subtotal) - charges.reduce((sum, charge) => sum + toNumber(charge.amount), 0)
  const itemRows = items.map((item, index) => `
    <tr>
      <td class="number">${String(index + 1).padStart(2, '0')}</td>
      <td class="item-name">${escapeHtml(item.productName || 'Item')}</td>
      <td class="align-right">${toNumber(item.qty).toLocaleString('en-IN', { maximumFractionDigits: 2 })} ${escapeHtml(item.unit || 'pcs')}</td>
      <td class="align-right">${formatCurrency(item.price)}</td>
      <td class="align-right">${formatCurrency(item.discount)}</td>
      <td class="align-right">${formatCurrency(item.tax)}</td>
      <td class="align-right amount">${formatCurrency(item.amount)}</td>
    </tr>
  `).join('')
  const returnRows = returns.flatMap(entry => (entry.items || []).map((item, index) => `
    <tr class="return-row">
      <td class="number">R${index + 1}</td>
      <td class="item-name">${escapeHtml(item.productName || 'Item')} <span class="return-label">RETURN</span></td>
      <td class="align-right">-${toNumber(item.qty).toLocaleString('en-IN', { maximumFractionDigits: 2 })} ${escapeHtml(item.unit || 'pcs')}</td>
      <td class="align-right">${formatCurrency(item.price)}</td>
      <td class="align-right">-</td>
      <td class="align-right">-</td>
      <td class="align-right amount">-${formatCurrency(item.amount)}</td>
    </tr>
  `)).join('')
  const chargeRows = charges.map(charge => `
    <div><span>${escapeHtml(charge.name)}</span><strong>${formatCurrency(charge.amount)}</strong></div>
  `).join('')
  const paymentRows = payments.map(payment => `
    <tr>
      <td>${escapeHtml(formatDate(payment.date))}</td>
      <td>${escapeHtml(payment.method || '-')}</td>
      <td>${escapeHtml(payment.notes || '-')}</td>
      <td class="align-right">${formatCurrency(payment.amount)}</td>
    </tr>
  `).join('')

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>${escapeHtml(documentNumber)}</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { padding: 26px; color: #33475b; background: #eef4f2; font-family: Arial, Helvetica, sans-serif; font-size: 12px; line-height: 1.5; }
        .container { max-width: 900px; margin: 0 auto; padding: 34px; border: 1px solid #dfeae7; border-top: 6px solid #0f766e; border-radius: 16px; background: #fff; box-shadow: 0 16px 42px rgba(16, 74, 67, .09); }
        .header { display: flex; align-items: flex-start; justify-content: space-between; gap: 22px; padding-bottom: 24px; border-bottom: 1px solid #e4efec; }
        .brand { display: flex; min-width: 0; align-items: center; gap: 16px; }
        .business-logo, .logo-fallback { display: grid; width: 96px; height: 68px; flex: 0 0 96px; place-items: center; border: 1px solid #d8eae6; border-radius: 50%; color: #0b5f59; background: #f0f8f6; object-fit: contain; }
        .logo-fallback { font-size: 25px; font-weight: 750; }
        .business-name { color: #20394c; font-size: 21px; font-weight: 750; letter-spacing: -.035em; }
        .business-address { margin-top: 5px; color: #718295; font-size: 10px; }
        .business-info { display: flex; flex-wrap: wrap; gap: 5px 13px; margin-top: 7px; color: #61798b; font-size: 9px; }
        .invoice-info { display: grid; min-width: 150px; justify-items: end; gap: 6px; color: #718295; font-size: 10px; text-align: right; }
        .invoice-title { padding: 6px 9px; border-radius: 999px; color: #0b5f59; background: #e8f5f2; font-size: 9px; font-weight: 750; letter-spacing: .07em; }
        .invoice-info strong { color: #20394c; font-size: 17px; }
        .parties { display: grid; margin: 21px 0; grid-template-columns: 1fr 1fr; gap: 13px; }
        .party, .details { display: flex; min-width: 0; flex-direction: column; gap: 7px; padding: 15px; border: 1px solid #e4efec; border-radius: 11px; background: #f8fbfa; }
        .section-label { color: #0f766e; font-size: 8px; font-weight: 750; letter-spacing: .12em; }
        .party strong { color: #253e50; font-size: 14px; }
        .party span:not(.section-label) { color: #65798a; font-size: 10px; }
        .details > div { display: flex; justify-content: space-between; gap: 12px; font-size: 10px; }
        .details > div span { color: #758698; }
        .details > div strong { color: #344b5d; text-align: right; }
        .items { width: 100%; border-collapse: collapse; font-size: 10px; }
        .items th { padding: 11px 8px; color: #f6fffd; background: #0f766e; font-size: 8px; letter-spacing: .04em; text-align: left; white-space: nowrap; }
        .items th:first-child { border-radius: 7px 0 0 0; }
        .items th:last-child { border-radius: 0 7px 0 0; }
        .items td { padding: 11px 8px; border-bottom: 1px solid #e9f0ee; color: #53687a; }
        .items tbody tr:nth-child(even) { background: #f8fbfa; }
        .items .number { width: 35px; color: #91a1ac; font-size: 9px; }
        .items .item-name { color: #2e4658; font-weight: 650; }
        .align-right { text-align: right; white-space: nowrap; }
        .items .amount { color: #263f50; font-weight: 700; }
        .items .return-row { background: #fff1f2; }
        .items .return-row td, .items .return-row .item-name { color: #be123c; }
        .return-label { display: inline-block; margin-left: 5px; padding: 2px 5px; border-radius: 999px; background: #ffe4e6; font-size: 7px; font-weight: 750; }
        .totals { display: grid; margin-top: 22px; grid-template-columns: 1fr minmax(240px, .8fr); gap: 28px; }
        .payment { display: flex; align-self: start; flex-direction: column; gap: 8px; padding: 15px; border: 1px solid #dcece7; border-radius: 11px; background: #f5faf8; }
        .payment strong { color: #0b5f59; font-size: 13px; }
        .payment span:not(.section-label) { color: #617789; font-size: 10px; }
        .summary { display: grid; gap: 10px; }
        .summary > div { display: flex; justify-content: space-between; gap: 12px; color: #64788a; font-size: 10px; }
        .summary > div strong { color: #344b5d; text-align: right; }
        .summary .return-total, .summary .return-total strong { color: #be123c; }
        .summary .grand-total { align-items: center; margin-top: 3px; padding: 13px 14px; border-radius: 9px; color: #e9fffb; background: #0b5f59; font-weight: 650; }
        .summary .grand-total strong { color: #fff; font-size: 16px; }
        .payment-history { display: grid; gap: 9px; margin-top: 22px; }
        .payment-history table { width: 100%; border-collapse: collapse; font-size: 10px; }
        .payment-history th { padding: 8px; color: #526a79; background: #edf5f2; font-size: 9px; text-align: left; }
        .payment-history td { padding: 8px; border-bottom: 1px solid #e9f0ee; color: #53687a; }
        .payment-qr { display: flex; align-items: center; justify-content: flex-end; gap: 16px; margin-top: 22px; padding: 16px; border: 1px solid #dcece7; border-radius: 11px; background: #f5faf8; }
        .payment-qr-code { padding: 7px; border-radius: 8px; background: #fff; }
        .payment-qr-info { display: grid; gap: 5px; color: #617789; font-size: 10px; }
        .payment-qr-info strong { color: #0b5f59; font-size: 13px; }
        .payment-qr-info span { overflow-wrap: anywhere; }
        .footer { display: flex; justify-content: space-between; gap: 12px; margin-top: 25px; padding-top: 15px; border-top: 1px solid #e4efec; color: #7d8f9e; font-size: 9px; }
        .footer strong { color: #0f766e; font-size: 10px; }
        @media (max-width: 600px) {
          body { padding: 10px; }
          .container { padding: 20px 14px; }
          .header { flex-direction: column; }
          .invoice-info { width: 100%; justify-items: start; text-align: left; }
          .parties, .totals { grid-template-columns: 1fr; gap: 10px; }
          .payment-qr { justify-content: flex-start; }
          .items { min-width: 650px; }
          .items-wrap { overflow-x: auto; }
          .footer { flex-direction: column; }
        }
        @page { margin: 12mm; }
        @media print {
          body { padding: 0; background: #fff; }
          .container { max-width: none; padding: 0; border: 0; border-top: 4px solid #0f766e; border-radius: 0; box-shadow: none; }
          .header, .parties, .totals, .payment-qr { break-inside: avoid; }
          .items thead { display: table-header-group; }
          .items tr { break-inside: avoid; }
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <div class="brand">
            ${business.logoUrl
              ? `<img class="business-logo" src="${escapeHtml(business.logoUrl)}" alt="Business logo">`
              : `<span class="logo-fallback">${escapeHtml((business.name || 'B').charAt(0).toUpperCase())}</span>`}
            <div>
              <div class="business-name">${escapeHtml(business.name || 'Your Business')}</div>
              ${business.address ? `<div class="business-address">${escapeHtml(business.address)}</div>` : ''}
              <div class="business-info">
                ${business.phone ? `<span>Phone: ${escapeHtml(business.phone)}</span>` : ''}
                ${business.gst ? `<span>GSTIN: ${escapeHtml(business.gst)}</span>` : ''}
              </div>
            </div>
          </div>
          <div class="invoice-info">
            <span class="invoice-title">${isPurchase ? 'PURCHASE RECEIPT' : 'TAX INVOICE'}</span>
            <strong>${escapeHtml(documentNumber)}</strong>
            <span>${escapeHtml(formatDate(date))}</span>
          </div>
        </div>

        <div class="parties">
          <div class="party">
            <span class="section-label">BILLED ${isPurchase ? 'FROM' : 'TO'}</span>
            <strong>${escapeHtml(customer?.name || 'N/A')}</strong>
            ${customer?.phone ? `<span>${escapeHtml(customer.phone)}</span>` : ''}
            ${customer?.address ? `<span>${escapeHtml(customer.address)}</span>` : ''}
          </div>
          <div class="details">
            <span class="section-label">TRANSACTION DETAILS</span>
            <div><span>${isPurchase ? 'Purchase no.' : 'Invoice no.'}</span><strong>${escapeHtml(documentNumber)}</strong></div>
            <div><span>Date</span><strong>${escapeHtml(formatDate(date))}</strong></div>
            ${billingTime ? `<div><span>Billing time</span><strong>${escapeHtml(formatTime(billingTime))}</strong></div>` : ''}
            ${lastEditedAt ? `<div><span>Updated bill</span><strong>${escapeHtml(formatDate(lastEditedAt))}</strong></div>` : ''}
            ${billReturnTotal > 0 ? `<div><span>Returns recorded</span><strong>${returns.length}</strong></div>` : ''}
            <div><span>Payment mode</span><strong>${escapeHtml(paymentMode || 'Cash')}</strong></div>
          </div>
        </div>

        <div class="items-wrap">
        <table class="items">
          <thead>
            <tr>
              <th class="number">#</th>
              <th>Item description</th>
              <th class="align-right">Qty</th>
              <th class="align-right">Unit price</th>
              <th class="align-right">Discount</th>
              <th class="align-right">Tax</th>
              <th class="align-right">Amount</th>
            </tr>
          </thead>
          <tbody>${itemRows}${returnRows}</tbody>
        </table>
        </div>

        <div class="totals">
          <div class="payment">
            <span class="section-label">PAYMENT</span>
            <strong>${toNumber(balance) <= 0 ? 'Paid in full' : 'Payment pending'}</strong>
            <span>Received: ${formatCurrency(received)}</span>
            <span>Balance: ${formatCurrency(balance)}</span>
          </div>
          <div class="summary">
            <div><span>Items subtotal</span><strong>${formatCurrency(subtotal)}</strong></div>
            <div><span>GST included in item amounts</span><strong>${formatCurrency(totalTax)}</strong></div>
            ${chargeRows}
            ${billReturnTotal > 0 ? `<div class="return-total"><span>Returns / credit</span><strong>-${formatCurrency(billReturnTotal)}</strong></div>` : ''}
            ${Math.abs(roundOff) >= 0.01 ? `<div><span>Rounding adjustment</span><strong>${formatCurrency(roundOff)}</strong></div>` : ''}
            <div class="grand-total">
              <span>${isPurchase ? 'Total purchase amount' : 'Total amount due'}</span>
              <strong>${formatCurrency(total)}</strong>
            </div>
          </div>
        </div>

        ${payments.length > 0 ? `
          <div class="payment-history">
            <span class="section-label">PAYMENT HISTORY</span>
            <table>
              <thead><tr><th>Date</th><th>Method</th><th>Notes</th><th class="align-right">Amount</th></tr></thead>
              <tbody>${paymentRows}</tbody>
            </table>
          </div>
        ` : ''}

        ${upiPaymentUrl ? `
          <div class="payment-qr">
            <div class="payment-qr-code">${upiQrMarkup}</div>
            <div class="payment-qr-info">
              <span class="section-label">SCAN TO PAY</span>
              <strong>${formatCurrency(balance)}</strong>
              <span>UPI ID: ${escapeHtml(business.upiId)}</span>
              <span>Payee: ${escapeHtml(business.upiPayeeName || business.name || 'Business')}</span>
            </div>
          </div>
        ` : ''}

        <div class="footer">
          <strong>Thank you for your business</strong>
          <span>This is an electronically generated document.</span>
        </div>
      </div>
    </body>
    </html>
  `
}

/**
 * Print bill
 */
export function printBill(formattedBill) {
  const html = generateBillHTML(formattedBill)

  // Try to open a new window for printing. Browsers may block popups, so handle that.
  let printWindow = null
  try {
    printWindow = window.open('', '', 'height=800,width=900')
  } catch (err) {
    printWindow = null
  }

  if (!printWindow) {
    // Popup blocked — provide a helpful message and fallback to opening in the same tab
    // Attempt to open a new tab as a last resort; if that also fails, show alert.
    try {
      const newTab = window.open()
      if (!newTab) {
        alert('Unable to open print window. Please allow popups for this site and try again.')
        return
      }
      newTab.document.write(html)
      newTab.document.close()
      // Give the browser a moment to render before printing
      setTimeout(() => {
        try {
          newTab.focus()
          newTab.print()
        } catch (e) {
          // ignore
        }
      }, 500)
      return
    } catch (e) {
      alert('Unable to open print window. Please allow popups for this site and try again.')
      return
    }
  }

  // Write content and ensure the document is ready before printing
  printWindow.document.open()
  printWindow.document.write(html)
  printWindow.document.close()

  // Focus and print when the new window has loaded. Use a timeout fallback for browsers
  // that don't reliably fire load for dynamically-written documents.
  const doPrint = () => {
    try {
      printWindow.focus()
      printWindow.print()
      // Optionally close the window after printing
      // printWindow.close()
    } catch (err) {
      // If print fails (e.g., due to browser restrictions), alert the user
      alert('Print failed. Please try printing from the opened bill window.')
    }
  }

  // Some browsers will fire onload, others may not — use both approaches.
  let didPrint = false
  printWindow.onload = () => {
    if (didPrint) return
    didPrint = true
    setTimeout(doPrint, 100)
  }

  // Fallback: ensure print is attempted after a short delay if onload doesn't fire
  setTimeout(() => {
    if (didPrint) return
    didPrint = true
    doPrint()
  }, 700)
}

/**
 * Generate WhatsApp share text
 */
export function generateWhatsAppText(formattedBill) {
  const { customer, total, id, date, billingTime, items = [], returns = [], returnTotal = 0, transactionType, received } = formattedBill
  const isPurchase = transactionType === 'purchase'
  const documentLabel = isPurchase ? 'Purchase' : 'Invoice'
  const documentNumber = getDocumentNumber(id, isPurchase)
  const formatDate = dateStr => new Date(dateStr).toLocaleDateString('en-GB')
  const formatTime = dateStr => new Date(dateStr).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  const formatCurrency = val => `Rs. ${toNumber(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const itemsList = items.map(item =>
    `- ${item.productName} | Qty: ${toNumber(item.qty)} | ${formatCurrency(item.amount)}`
  ).join('\n')
  const returnsList = returns.flatMap(entry => (entry.items || []).map(item =>
    `- RETURN ${item.productName} | Qty: ${toNumber(item.qty)} | -${formatCurrency(item.amount)}`
  )).join('\n')
  const balance = Math.max(0, total - toNumber(received))

  return `Hi ${customer?.name || (isPurchase ? 'Supplier' : 'Customer')},

Your ${documentLabel.toLowerCase()} details are ready.

${documentLabel} #: ${documentNumber}
Date: ${formatDate(date)}
${billingTime ? `Billing Time: ${formatTime(billingTime)}\n` : ''}

Items:
${itemsList || '- No items recorded'}
${returnTotal > 0 ? `\nReturns:\n${returnsList}\nReturn credit: -${formatCurrency(returnTotal)}` : ''}

Total Amount: ${formatCurrency(total)}
Received: ${formatCurrency(received)}
Balance: ${formatCurrency(balance)}

${isPurchase ? 'Regards' : 'Thank you!'}`
}

/**
 * Share via WhatsApp
 */
export function shareViaWhatsApp(phone, text) {
  const encodedText = encodeURIComponent(text)
  const phoneDigits = phone.replace(/\D/g, '')
  const cleanPhone = phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits
  const whatsappURL = `https://wa.me/${cleanPhone}?text=${encodedText}`
  window.open(whatsappURL, '_blank')
}

export function canShareBillImage() {
  if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function' || typeof File === 'undefined') {
    return false
  }

  try {
    return navigator.canShare({ files: [new File([''], 'bill.png', { type: 'image/png' })] })
  } catch {
    return false
  }
}

/**
 * Render the bill as a PNG and use native file sharing when supported.
 * Otherwise, download the image so it can be attached to a WhatsApp chat.
 */
export async function shareBillAsImage(formattedBill) {
  const frame = document.createElement('iframe')
  frame.title = 'Bill image preview'
  frame.tabIndex = -1
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:940px;height:1800px;border:0;'

  try {
    const frameLoaded = new Promise(resolve => {
      frame.onload = resolve
    })
    document.body.appendChild(frame)
    frame.contentDocument.open()
    frame.contentDocument.write(generateBillHTML(formattedBill))
    frame.contentDocument.close()
    await frameLoaded

    const bill = frame.contentDocument.querySelector('.container')
    if (!bill) throw new Error('Unable to render the bill image')

    await frame.contentDocument.fonts?.ready
    await Promise.all(Array.from(bill.querySelectorAll('img')).map(image => (
      image.complete
        ? Promise.resolve()
        : new Promise(resolve => {
          image.onload = resolve
          image.onerror = resolve
        })
    )))

    const canvas = await html2canvas(bill, {
      backgroundColor: '#eef4f2',
      scale: 2,
      useCORS: true,
      windowWidth: 940,
    })
    const imageBlob = await new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob) resolve(blob)
        else reject(new Error('Unable to create the bill image'))
      }, 'image/png')
    })
    const safeId = String(formattedBill.id || 'bill').replace(/[^a-z0-9_-]/gi, '-')
    const filename = `bill-${safeId}.png`

    if (typeof File !== 'undefined' && canShareBillImage()) {
      const file = new File([imageBlob], filename, { type: 'image/png' })
      try {
        await navigator.share({ files: [file], title: `Bill ${formattedBill.id || ''}` })
        return { shared: true }
      } catch (error) {
        if (error?.name === 'AbortError') return { cancelled: true }
        return { downloaded: downloadBillImage(imageBlob, filename), shareError: error?.message }
      }
    }

    return { downloaded: downloadBillImage(imageBlob, filename) }
  } catch (error) {
    return { error: error?.message || String(error) }
  } finally {
    frame.remove()
  }
}

function downloadBillImage(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60 * 1000)
  return true
}

/**
 * Generate a PDF blob from the formatted bill and share or download it.
 * - On supporting mobile browsers, will invoke the Web Share API with the PDF file (so WhatsApp can be chosen).
 * - On desktop or unsupported browsers, triggers a download and informs the user to attach manually to WhatsApp.
 */
export async function shareBillAsPdf(formattedBill) {
  const { id } = formattedBill
  // Create an offscreen container to render the bill HTML
  const container = document.createElement('div')
  container.style.position = 'fixed'
  container.style.left = '-9999px'
  container.style.top = '0'
  container.innerHTML = generateBillHTML(formattedBill)
  document.body.appendChild(container)

  try {
    // Generate PDF blob using html2pdf
    const worker = html2pdf().from(container).set({
      margin: 10,
      filename: `invoice-${id}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    })

    // html2pdf doesn't expose a direct promise for blob in typings, use toPdf().output('blob')
    const pdfBlob = await worker.toPdf().output('blob')

    const file = new File([pdfBlob], `invoice-${id}.pdf`, { type: 'application/pdf' })

    // Use Web Share API with files when available (mobile)
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: `Invoice ${id}` })
        return { shared: true }
      } catch (err) {
        // sharing canceled or failed
        return { shared: false, error: err?.message }
      }
    }

    // Fallback: download the PDF and instruct user to attach manually
    const url = URL.createObjectURL(pdfBlob)
    const a = document.createElement('a')
    a.href = url
    a.download = `invoice-${id}.pdf`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60 * 1000)
    return { downloaded: true }
  } catch (err) {
    return { error: err?.message || String(err) }
  } finally {
    // Clean up
    if (container && container.parentNode) container.parentNode.removeChild(container)
  }
}

/**
 * Generate email subject and body
 */
export function generateEmailContent(formattedBill) {
  const { customer, total, id, date, billingTime, items = [], returns = [], returnTotal = 0, transactionType, received } = formattedBill
  const isPurchase = transactionType === 'purchase'
  const documentLabel = isPurchase ? 'Purchase' : 'Invoice'
  const formatDate = dateStr => new Date(dateStr).toLocaleDateString('en-GB')
  const formatTime = dateStr => new Date(dateStr).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  const formatCurrency = val => `Rs. ${toNumber(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const balance = Math.max(0, total - toNumber(received))

  const documentNumber = getDocumentNumber(id, isPurchase)
  const subject = `${documentLabel} details #${documentNumber} - ${formatDate(date)}`

  const itemsList = items.map(item => `• ${item.productName} - Qty: ${toNumber(item.qty)} - ${formatCurrency(item.amount)}`).join('\n')
  const returnsList = returns.flatMap(entry => (entry.items || []).map(item =>
    `• RETURN ${item.productName} - Qty: ${toNumber(item.qty)} - ${formatCurrency(item.amount)}`
  )).join('\n')

  const body = `Hi ${customer?.name || (isPurchase ? 'Supplier' : 'Customer')},

Please find your ${documentLabel.toLowerCase()} details below:

${documentLabel} Number: ${documentNumber}
Date: ${formatDate(date)}
${billingTime ? `Billing Time: ${formatTime(billingTime)}\n` : ''}

Items:
${itemsList || '- No items recorded'}
${returnTotal > 0 ? `\nReturns:\n${returnsList}\nReturn credit: -${formatCurrency(returnTotal)}` : ''}

Total Amount: ${formatCurrency(total)}
Received: ${formatCurrency(received)}
Balance: ${formatCurrency(balance)}

${isPurchase ? 'Regards,' : 'Thank you for your business!'}

Best regards`

  return { subject, body }
}

/**
 * Share via Email
 */
export function shareViaEmail(email, subject, body) {
  const encodedSubject = encodeURIComponent(subject)
  const encodedBody = encodeURIComponent(body)
  const mailtoURL = `mailto:${email}?subject=${encodedSubject}&body=${encodedBody}`
  window.location.href = mailtoURL
}
