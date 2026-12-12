import { toNumber } from './math'

export function isValidUpiId(value) {
  return /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9.-]{2,64}$/.test(String(value || '').trim())
}

export function createUpiPaymentUrl(sale, business) {
  const isPurchase = sale.transactionType === 'purchase' || Boolean(sale.supplierId && !sale.customerId)
  const upiId = String(business?.upiId || '').trim()
  if (isPurchase || !isValidUpiId(upiId)) return ''

  const total = toNumber(sale.total)
  const received = Array.isArray(sale.payments) && sale.payments.length
    ? sale.payments.reduce((sum, payment) => sum + toNumber(payment.amount), 0)
    : sale.received !== undefined
      ? toNumber(sale.received)
      : sale.paymentMode === 'cash' ? total : 0
  const amountDue = Math.max(0, total - received)
  if (amountDue <= 0) return ''

  const invoiceNumber = String(sale.id || 'invoice')
  const payeeName = String(business.upiPayeeName || business.name || 'Business').trim()
  const params = new URLSearchParams({
    pa: upiId,
    pn: payeeName,
    am: amountDue.toFixed(2),
    cu: 'INR',
    tn: `Payment for ${invoiceNumber}`,
  })

  return `upi://pay?${params.toString()}`
}
