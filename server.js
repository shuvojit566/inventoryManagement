const jsonServer = require('json-server')
const crypto = require('crypto')
const path = require('path')
const fs = require('fs')

const server = jsonServer.create()
const dbFile = process.env.DB_FILE
  ? path.resolve(process.env.DB_FILE)
  : path.join(__dirname, 'db.json')

if (process.env.DB_FILE && !fs.existsSync(dbFile)) {
  fs.mkdirSync(path.dirname(dbFile), { recursive: true })
  fs.copyFileSync(path.join(__dirname, 'db.json'), dbFile)
}

const router = jsonServer.router(dbFile)
if (!router.db.has('visitorFeedback').value()) {
  router.db.set('visitorFeedback', []).write()
}
const middlewares = jsonServer.defaults({})

// Configure CORS with environment-specific settings
server.use((req, res, next) => {
  const origin = req.headers.origin
  const nodeEnv = process.env.NODE_ENV || 'development'
  
  // List of allowed origins
  const allowedOrigins = [
    'http://localhost:5173',          // Local Vite dev
    'http://localhost:3000',          // Local production build
    'http://127.0.0.1:5173',          // Local fallback
    'http://127.0.0.1:3000',          // Local fallback
    'http://localhost',               // Localhost
    process.env.FRONTEND_URL,         // Production frontend from env
  ].filter(url => url && url.trim())  // Filter out empty strings
  
  // In development: allow all origins for easier testing
  if (nodeEnv === 'development' || process.env.ALLOW_ALL_CORS === 'true') {
    res.header('Access-Control-Allow-Origin', '*')
  } else {
    // In production: only allow specific origins
    if (origin && allowedOrigins.includes(origin)) {
      res.header('Access-Control-Allow-Origin', origin)
    } else if (origin) {
      // Log rejected origins for debugging
      console.warn(`[CORS] Rejected origin: ${origin}`)
    }
  }
  
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-User-Id')
  res.header('Access-Control-Allow-Credentials', 'true')
  res.header('Access-Control-Max-Age', '86400')
  
  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200)
  }
  next()
})

server.use(middlewares)
server.use(jsonServer.bodyParser)

server.get('/health', (req, res) => {
  res.json({ status: 'ok' })
})

function formatVisitorFeedback(item) {
  const { id, name, rating, message, createdAt } = item
  return { id, name, rating, message, createdAt }
}

server.get('/visitor-feedback', (req, res) => {
  const items = router.db.get('visitorFeedback').value() || []
  res.json(
    items
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(formatVisitorFeedback)
  )
})

server.post('/visitor-feedback', (req, res) => {
  const body = req.body || {}
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const message = typeof body.message === 'string' ? body.message.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim() : ''
  const rating = body.rating === undefined || body.rating === null || body.rating === ''
    ? null
    : Number(body.rating)

  if (!name || name.length > 80) {
    return res.status(400).json({ error: 'Please enter a name of 1 to 80 characters.' })
  }
  if (!message || message.length > 1000) {
    return res.status(400).json({ error: 'Please enter a message of 1 to 1000 characters.' })
  }
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return res.status(400).json({ error: 'Please enter a valid email address or leave it blank.' })
  }
  if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
    return res.status(400).json({ error: 'Rating must be a whole number from 1 to 5.' })
  }

  const item = {
    id: `vf${Date.now()}${crypto.randomBytes(4).toString('hex')}`,
    name,
    email,
    rating,
    message,
    createdAt: new Date().toISOString(),
  }
  router.db.get('visitorFeedback').push(item).write()
  res.status(201).json(formatVisitorFeedback(item))
})

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex')
}

function omitPassword(user) {
  const { passwordHash, ...rest } = user
  return rest
}

function normalizeUser(user) {
  if (!user) return null
  const role = user.role || 'OWNER'
  return { ...user, role }
}

const LAST_SEEN_UPDATE_INTERVAL_MS = 5 * 60 * 1000

function updateLastSeen(user, force = false) {
  if (!user || user.role === 'ADMIN') return null

  const previousLastSeen = Date.parse(user.lastSeenAt || '')
  if (
    !force &&
    Number.isFinite(previousLastSeen) &&
    Date.now() - previousLastSeen < LAST_SEEN_UPDATE_INTERVAL_MS
  ) {
    return user.lastSeenAt
  }

  const lastSeenAt = new Date().toISOString()
  router.db.get('users').find({ id: user.id }).assign({ lastSeenAt }).write()
  user.lastSeenAt = lastSeenAt
  return lastSeenAt
}

function getUserById(userId) {
  return normalizeUser(router.db.get('users').find({ id: userId }).value())
}

function getRequestUserId(req) {
  const auth = req.headers.authorization || ''
  const authUserId = auth.startsWith('Bearer ') ? auth.slice(7).trim() : null
  const headerUserId = req.headers['x-user-id'] || req.headers['X-User-Id'] || null
  const bodyUserId = req.body && req.body.userId ? req.body.userId : null
  const queryUserId = req.query && req.query.userId ? req.query.userId : null
  return authUserId || headerUserId || bodyUserId || queryUserId
}

function getEffectiveUserId(req) {
  const currentUser = req.user || null
  if (!currentUser) {
    return getRequestUserId(req)
  }

  if (currentUser.role === 'MANAGER') {
    return currentUser.managedOwnerId || currentUser.createdBy || currentUser.id
  }

  return currentUser.id || getRequestUserId(req)
}

function isRestrictedAccountRoute(req) {
  const path = req.path || ''
  const isProfileUpdate = /^\/users\/[^/]+$/.test(path) && ['PATCH', 'PUT', 'DELETE'].includes(req.method)
  const isSettingsRoute = path === '/settings' || /^\/settings\//.test(path)
  const isAccountRoute = path === '/account'
  const isPasswordRoute = path === '/reset-password'
  return isProfileUpdate || isSettingsRoute || isAccountRoute || isPasswordRoute
}

function authorizeRoles(allowedRoles = []) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied. Insufficient permissions.' })
    }
    next()
  }
}

server.post('/login', (req, res) => {
  const { email, passwordHash } = req.body
  if (!email || !passwordHash) {
    return res.status(400).json({ error: 'Email and password are required.' })
  }

  const user = router.db.get('users').find({ email }).value()
  if (!user || user.passwordHash !== passwordHash) {
    return res.status(401).json({ error: 'Invalid credentials.' })
  }

  const normalizedUser = normalizeUser(user)
  if (normalizedUser.role !== user.role) {
    router.db.get('users').find({ id: user.id }).assign({ role: normalizedUser.role }).write()
  }

  updateLastSeen(user, true)
  return res.json(omitPassword({ ...normalizedUser, lastSeenAt: user.lastSeenAt }))
})

server.post('/admin-login', (req, res) => {
  const { email, passwordHash } = req.body
  if (!email || !passwordHash) {
    return res.status(400).json({ error: 'Email and password are required.' })
  }

  const user = router.db.get('users').find({ email }).value()
  if (!user || user.passwordHash !== passwordHash) {
    return res.status(401).json({ error: 'Invalid credentials.' })
  }

  if (user.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Admin access required.' })
  }

  // Update last login
  router.db
    .get('users')
    .find({ id: user.id })
    .assign({ lastLogin: new Date().toISOString() })
    .write()

  return res.json(omitPassword(user))
})

server.post('/register', (req, res) => {
  const {
    fullName,
    businessName,
    email,
    phone,
    password,
    confirmPassword,
    gstNumber,
    businessAddress,
    businessType,
    logoUrl,
    invoicePrefix,
    currency,
    taxSettings,
  } = req.body

  if (!fullName || !email || !phone || !password || !confirmPassword) {
    return res.status(400).json({ error: 'Full name, email, phone and password are required.' })
  }

  if (password !== confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' })
  }

  const existingEmail = router.db.get('users').find({ email }).value()
  if (existingEmail) {
    return res.status(400).json({ error: 'Email is already registered.' })
  }

  const normalizedPhone = phone.replace(/\D/g, '')
  const existingPhone = router.db.get('users').find(u => u.phone.replace(/\D/g, '') === normalizedPhone).value()
  if (existingPhone) {
    return res.status(400).json({ error: 'Mobile number is already registered.' })
  }

  const id = `u${Date.now()}`
  const role = 'OWNER'
  const user = {
    id,
    fullName,
    businessName: businessName || `${fullName}'s Business`,
    email,
    phone: normalizedPhone,
    passwordHash: hashPassword(password),
    gstNumber: gstNumber || '',
    businessAddress: businessAddress || '',
    businessType: businessType || '',
    logoUrl: logoUrl || '',
    invoicePrefix: invoicePrefix || 'INV',
    currency: currency || 'INR',
    taxSettings: taxSettings || 'GST',
    role,
    createdAt: new Date().toISOString(),
  }

  router.db.get('users').push(user).write()

  const business = {
    id: `b${Date.now()}`,
    userId: id,
    name: user.businessName,
    gstin: user.gstNumber,
  }
  router.db.get('businesses').push(business).write()

  const settings = {
    id: `s${Date.now()}`,
    userId: id,
    requireGSTIN: false,
    stopOnNegativeStock: true,
    passcodeLock: false,
    auditTrail: true,
    printTheme: 'GST Theme 1',
  }
  router.db.get('settings').push(settings).write()

  return res.json(omitPassword(user))
})

server.post('/reset-password', (req, res) => {
  const { email, phone, newPassword } = req.body
  if (!email || !phone || !newPassword) {
    return res.status(400).json({ error: 'Email, phone, and new password are required.' })
  }

  if (req.user && req.user.role === 'MANAGER') {
    return res.status(403).json({ error: 'Access denied: Managers cannot modify profile or account settings' })
  }

  const normalizedPhone = phone.replace(/\D/g, '')
  const user = router.db
    .get('users')
    .find(u => u.email === email && u.phone.replace(/\D/g, '') === normalizedPhone)
    .value()

  if (!user) {
    return res.status(400).json({ error: 'Could not verify account with the provided email and phone number.' })
  }

  router.db
    .get('users')
    .find({ id: user.id })
    .assign({ passwordHash: hashPassword(newPassword) })
    .write()

  return res.json({ message: 'Password reset successfully.' })
})

server.delete('/account', (req, res) => {
  const { password } = req.body
  if (!password) {
    return res.status(400).json({ error: 'Password is required.' })
  }

  if (req.user && req.user.role === 'MANAGER') {
    return res.status(403).json({ error: 'Access denied: Managers cannot modify profile or account settings' })
  }

  const auth = req.headers.authorization || ''
  const userId = auth.startsWith('Bearer ') ? auth.slice(7).trim() : null
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required.' })
  }

  const user = router.db.get('users').find({ id: userId }).value()
  if (!user) {
    return res.status(404).json({ error: 'User not found.' })
  }

  const passwordHash = hashPassword(password)
  if (user.passwordHash !== passwordHash) {
    return res.status(401).json({ error: 'Incorrect password.' })
  }

  try {
    const collections = ['businesses', 'products', 'customers', 'sales', 'purchases', 'expenses', 'settings']

    for (const collection of collections) {
      const items = router.db.get(collection).filter(item => item.userId === userId).value()
      items.forEach(item => {
        router.db.get(collection).remove({ id: item.id }).write()
      })
    }

    router.db.get('users').remove({ id: userId }).write()

    return res.json({ success: true, message: 'Your account has been permanently deleted.' })
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete account.' })
  }
})

// Admin endpoints
function isAdmin(req, res, next) {
  const auth = req.headers.authorization || ''
  const adminId = auth.startsWith('Bearer ') ? auth.slice(7).trim() : null
  if (!adminId) {
    return res.status(401).json({ error: 'Authentication required.' })
  }

  const admin = router.db.get('users').find({ id: adminId }).value()
  if (!admin || admin.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Admin access required.' })
  }

  req.adminId = adminId
  next()
}

server.get('/admin/users', isAdmin, (req, res) => {
  const page = parseInt(req.query.page) || 1
  const limit = parseInt(req.query.limit) || 10
  const offset = (page - 1) * limit

  const allUsers = router.db.get('users').filter(u => u.role !== 'ADMIN').value()
  const total = allUsers.length
  const users = allUsers.slice(offset, offset + limit).map(omitPassword)

  return res.json({
    users,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  })
})

server.get('/admin/users/search/:term', isAdmin, (req, res) => {
  const term = decodeURIComponent(req.params.term).toLowerCase()
  const users = router.db.get('users')
    .filter(u => u.role !== 'ADMIN' && (
      u.fullName.toLowerCase().includes(term) ||
      u.email.toLowerCase().includes(term) ||
      u.businessName.toLowerCase().includes(term) ||
      u.phone.includes(term)
    ))
    .value()
    .map(omitPassword)

  return res.json(users)
})

server.get('/admin/users/:id', isAdmin, (req, res) => {
  const user = router.db.get('users').find({ id: req.params.id }).value()
  if (!user || user.role === 'ADMIN') {
    return res.status(404).json({ error: 'User not found.' })
  }

  const businesses = router.db.get('businesses').filter({ userId: user.id }).value()
  const products = router.db.get('products').filter({ userId: user.id }).value()
  const customers = router.db.get('customers').filter({ userId: user.id }).value()
  const sales = router.db.get('sales').filter({ userId: user.id }).value()
  const purchases = router.db.get('purchases').filter({ userId: user.id }).value()
  const settings = router.db.get('settings').find({ userId: user.id }).value() || {}
  const configuredThresholds = settings.lowStockThresholds || {}
  const defaultThresholdValue = Number(settings.lowStockDefaultThreshold)
  const defaultThreshold = Number.isFinite(defaultThresholdValue) && defaultThresholdValue >= 0
    ? defaultThresholdValue
    : 10
  const lowStockItems = products.filter(product => {
    const stock = Number(product.stock)
    if (!Number.isFinite(stock)) return false

    const customThreshold = configuredThresholds[String(product.id)]
    const thresholdValue = customThreshold === undefined || customThreshold === ''
      ? defaultThreshold
      : Number(customThreshold)
    const threshold = Number.isFinite(thresholdValue) && thresholdValue >= 0
      ? thresholdValue
      : defaultThreshold
    return stock <= threshold
  })

  const totalSalesAmount = sales.reduce((sum, s) => sum + (parseFloat(s.total) || 0), 0)
  const totalPurchasesAmount = purchases.reduce((sum, p) => sum + (parseFloat(p.total) || 0), 0)

  return res.json({
    ...omitPassword(user),
    inventoryOverview: {
      totalBusinesses: businesses.length,
      totalProducts: products.length,
      totalLowStockProducts: lowStockItems.length,
      totalCustomers: customers.length,
      inventoryItems: products.slice(0, 8).map(({ id, name, sku, stock, unit }) => ({
        id,
        name,
        sku,
        stock,
        unit,
      })),
      lowStockItems: lowStockItems.slice(0, 5).map(({ id, name, stock }) => ({ id, name, stock })),
    },
    statistics: {
      totalBusinesses: businesses.length,
      totalProducts: products.length,
      totalCustomers: customers.length,
      totalSales: sales.length,
      totalPurchases: purchases.length,
      totalSalesAmount,
      totalPurchasesAmount,
    },
  })
})

server.patch('/admin/users/:id', isAdmin, (req, res) => {
  const user = router.db.get('users').find({ id: req.params.id }).value()
  if (!user || user.role === 'ADMIN') {
    return res.status(404).json({ error: 'User not found.' })
  }

  const { status } = req.body
  if (!status) {
    return res.status(400).json({ error: 'Status is required.' })
  }

  router.db
    .get('users')
    .find({ id: req.params.id })
    .assign({ status, updatedAt: new Date().toISOString() })
    .write()

  const updatedUser = router.db.get('users').find({ id: req.params.id }).value()
  return res.json(omitPassword(updatedUser))
})

server.post('/admin/users/:id/reset-password', isAdmin, (req, res) => {
  const user = router.db.get('users').find({ id: req.params.id }).value()
  if (!user || user.role === 'ADMIN') {
    return res.status(404).json({ error: 'User not found.' })
  }

  const tempPassword = Math.random().toString(36).slice(2, 10)
  const passwordHash = hashPassword(tempPassword)

  router.db
    .get('users')
    .find({ id: req.params.id })
    .assign({ passwordHash })
    .write()

  return res.json({
    success: true,
    message: 'Password reset successful. Temporary password has been set.',
    tempPassword: tempPassword,
  })
})

server.post('/users/create-manager', (req, res) => {
  const { fullName, email, temporaryPassword } = req.body
  if (!fullName || !email || !temporaryPassword) {
    return res.status(400).json({ error: 'Full name, email, and temporary password are required.' })
  }

  const requesterId = getRequestUserId(req)
  const requester = requesterId ? getUserById(requesterId) : null
  if (!requester || requester.role !== 'OWNER') {
    return res.status(403).json({ error: 'Access denied: Owners only.' })
  }

  const existingEmail = router.db.get('users').find({ email }).value()
  if (existingEmail) {
    return res.status(400).json({ error: 'Email is already registered.' })
  }

  const id = `u${Date.now()}`
  const owner = getUserById(requesterId)
  const user = {
    id,
    fullName,
    businessName: owner?.businessName || `${fullName}'s Business`,
    email,
    phone: '',
    passwordHash: hashPassword(temporaryPassword),
    gstNumber: '',
    businessAddress: '',
    businessType: '',
    logoUrl: '',
    invoicePrefix: 'INV',
    currency: 'INR',
    taxSettings: 'GST',
    role: 'MANAGER',
    managedOwnerId: requesterId,
    createdBy: requesterId,
    createdAt: new Date().toISOString(),
  }

  router.db.get('users').push(user).write()
  return res.status(201).json(omitPassword(user))
})

server.delete('/admin/users/:id', isAdmin, (req, res) => {
  const user = router.db.get('users').find({ id: req.params.id }).value()
  if (!user || user.role === 'ADMIN') {
    return res.status(404).json({ error: 'User not found.' })
  }

  try {
    const userId = req.params.id
    const collections = ['businesses', 'products', 'customers', 'sales', 'purchases', 'expenses', 'settings']

    for (const collection of collections) {
      const items = router.db.get(collection).filter(item => item.userId === userId).value()
      items.forEach(item => {
        router.db.get(collection).remove({ id: item.id }).write()
      })
    }

    router.db.get('users').remove({ id: userId }).write()

    return res.json({ success: true, message: 'User account deleted successfully.' })
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete user.' })
  }
})

server.get('/admin/dashboard-stats', isAdmin, (req, res) => {
  const users = router.db.get('users').filter(u => u.role !== 'ADMIN').value()
  const businesses = router.db.get('businesses').value()
  const products = router.db.get('products').value()
  const customers = router.db.get('customers').value()
  const sales = router.db.get('sales').value()
  const purchases = router.db.get('purchases').value()

  const totalSalesAmount = sales.reduce((sum, s) => sum + (parseFloat(s.total) || 0), 0)
  const totalPurchasesAmount = purchases.reduce((sum, p) => sum + (parseFloat(p.total) || 0), 0)

  // Calculate parts revenue (sum of product line amounts) and labour/service revenue (sum of various service fields)
  const partsRevenue = sales.reduce((sum, s) => {
    const partsTotal = Array.isArray(s.items) ? s.items.reduce((a, i) => a + (parseFloat(i.amount) || 0), 0) : 0
    return sum + partsTotal
  }, 0)

  const labourRevenue = sales.reduce((sum, s) => {
    const mech = parseFloat(s.mechanicCharge) || 0
    const labour = parseFloat(s.labourCharge) || 0
    const install = parseFloat(s.installationCharge) || 0
    const service = parseFloat(s.serviceCharge) || 0
    const other = parseFloat(s.otherCharges) || 0
    return sum + mech + labour + install + service + other
  }, 0)

  const totalRevenue = partsRevenue + labourRevenue
  const now = Date.now()
  const activeSince = now - 30 * 24 * 60 * 60 * 1000
  const activeUsersLast30Days = users.filter(user => {
    const lastSeen = Date.parse(user.lastSeenAt || user.lastLogin || '')
    return Number.isFinite(lastSeen) && lastSeen >= activeSince && lastSeen <= now
  }).length
  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)
  const newUsersThisMonth = users.filter(user => {
    const createdAt = Date.parse(user.createdAt || '')
    return Number.isFinite(createdAt) && createdAt >= monthStart.getTime()
  }).length
  const recentUsers = users
    .slice()
    .sort((a, b) => {
      const aActivity = Date.parse(a.lastSeenAt || a.createdAt || '') || 0
      const bActivity = Date.parse(b.lastSeenAt || b.createdAt || '') || 0
      return bActivity - aActivity
    })
    .slice(0, 8)

  return res.json({
    totalUsers: users.length,
    totalBusinesses: businesses.length,
    totalProducts: products.length,
    totalCustomers: customers.length,
    totalSales: sales.length,
    totalPurchases: purchases.length,
    totalRevenue,
    partsRevenue,
    labourRevenue,
    activeUsersLast30Days,
    newUsersThisMonth,
    recentUsers: recentUsers.map(omitPassword),
    stats: {
      totalSalesAmount,
      totalPurchasesAmount,
      partsRevenue,
      labourRevenue,
    },
  })
})

server.use((req, res, next) => {
  const publicPaths = ['/login', '/register', '/reset-password']
  if (publicPaths.includes(req.path)) {
    return next()
  }

  const userId = getRequestUserId(req)
  if (!userId) {
    return res.status(401).json({ error: 'Authentication required.' })
  }

  req.userId = userId
  req.user = getUserById(userId)
  updateLastSeen(req.user)

  if (req.user && req.user.role === 'MANAGER' && isRestrictedAccountRoute(req)) {
    return res.status(403).json({ error: 'Access denied: Managers cannot modify profile or account settings' })
  }

  const effectiveUserId = getEffectiveUserId(req)

  if (req.method === 'GET') {
    if (req.path.startsWith('/users')) {
      return next()
    }
    req.query = req.query || {}
    req.query.userId = effectiveUserId
  }

  if (req.method === 'POST') {
    if (!req.path.startsWith('/users')) {
      req.body = req.body || {}
      req.body.userId = effectiveUserId
    }
  }

  if (['PATCH', 'PUT', 'DELETE'].includes(req.method)) {
    const match = req.path.match(/^\/([^\/]+)\/([^\/]+)/)
    if (match) {
      const collection = match[1]
      const id = match[2]
      // Try direct match first
      let item = router.db.get(collection).find({ id }).value()
      // If not found and id looks numeric, try numeric match to handle number ids in db.json
      if (!item) {
        const numericId = Number(id)
        if (!Number.isNaN(numericId)) {
          item = router.db.get(collection).find(i => i.id === numericId).value()
        }
      }
      // Also attempt matching by stringified id of numeric stored ids
      if (!item) {
        item = router.db.get(collection).find(i => String(i.id) === String(id)).value()
      }

      if (!item) {
        return res.status(404).json({ error: 'Resource not found.' })
      }

      // Allow operations when the item belongs to the authenticated user OR
      // when the item has no userId (legacy/imported data). If userId is missing,
      // attach it so future operations work normally.
      if (item.userId && item.userId !== userId) {
        return res.status(404).json({ error: 'Resource not found.' })
      }

      if (!item.userId) {
        try {
          router.db.get(collection).find(i => String(i.id) === String(item.id)).assign({ userId }).write()
          // refresh item reference after assign
          item = router.db.get(collection).find(i => String(i.id) === String(item.id)).value()
        } catch (err) {
          console.warn('[DB] Failed to assign userId to existing item:', err)
        }
      }

      if (collection === 'users' && String(id) !== String(userId)) {
        return res.status(403).json({ error: 'Cannot modify another user.' })
      }
    }
  }

  next()
})

server.patch('/businesses/:id', (req, res) => {
  if (req.user?.role !== 'OWNER') {
    return res.status(403).json({ error: 'Only business owners can update payment details.' })
  }

  const business = router.db.get('businesses').find({ id: req.params.id }).value()
  if (!business || business.userId !== req.user.id) {
    return res.status(404).json({ error: 'Business not found.' })
  }

  const upiId = String(req.body?.upiId || '').trim()
  const upiPayeeName = String(req.body?.upiPayeeName || '').trim()
  if (upiId && !/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9.-]{2,64}$/.test(upiId)) {
    return res.status(400).json({ error: 'Enter a valid UPI ID, such as name@bank.' })
  }
  if (upiPayeeName.length > 100) {
    return res.status(400).json({ error: 'UPI payee name must be 100 characters or fewer.' })
  }

  router.db
    .get('businesses')
    .find({ id: business.id })
    .assign({ upiId, upiPayeeName })
    .write()

  return res.json(router.db.get('businesses').find({ id: business.id }).value())
})

function isFiniteAmount(value) {
  return (
    (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) &&
    Number.isFinite(Number(value))
  )
}

function isPositiveAmount(value) {
  return isFiniteAmount(value) && Number(value) > 0
}

server.use((req, res, next) => {
  if (req.method !== 'POST') return next()

  const body = req.body || {}
  if (req.path === '/products') {
    if (!String(body.name || '').trim()) {
      return res.status(400).json({ error: 'Product name is required.' })
    }
    if (!isPositiveAmount(body.purchasePrice) || !isPositiveAmount(body.sellingPrice)) {
      return res.status(400).json({ error: 'Purchase and selling prices must be greater than zero.' })
    }
    if (
      !isFiniteAmount(body.stock) ||
      Number(body.stock) < 0
    ) {
      return res.status(400).json({ error: 'A valid stock quantity is required.' })
    }
  }

  if (req.path === '/sales' || req.path === '/purchases') {
    const items = Array.isArray(body.items) ? body.items : []
    if (!items.length || items.some(item =>
      !item ||
      !item.productId ||
      !isPositiveAmount(item.qty) ||
      !isPositiveAmount(item.price)
    )) {
      return res.status(400).json({
        error: 'Add at least one product and enter a quantity and price greater than zero for every item.',
      })
    }
  }

  next()
})

server.use(router)

const port = process.env.PORT || 4000
const host = process.env.HOST || '0.0.0.0'

server.listen(port, host, () => {
  const address = host === '0.0.0.0' ? 'localhost' : host
  console.log(`JSON Server is running on http://${address}:${port}`)
  if (host === '0.0.0.0') {
    console.log(`[Mobile Access] Use your machine IP address instead of localhost`)
    console.log(`[Example] http://<YOUR_IP>:${port}`)
  }
})
