import React, { useState } from 'react'
import useStore from '../store/useStore'
import { toNumber } from '../utils/math'
import { Trash2, Edit, Plus, AlertCircle, Search } from 'lucide-react'
import DeleteConfirmModal from '../components/DeleteConfirmModal'

export default function ProductsManagement() {
  const store = useStore()
  const [isAdding, setIsAdding] = useState(false)
  const [editId, setEditId] = useState(null)
  const [form, setForm] = useState({ name: '', hsn: '', purchasePrice: '', sellingPrice: '', stock: '' })
  const [productSearch, setProductSearch] = useState('')
  const [message, setMessage] = useState(null)
  const [productToDelete, setProductToDelete] = useState(null)
  const [deletingProduct, setDeletingProduct] = useState(false)
  const filteredProducts = store.products.filter(product => {
    const query = productSearch.trim().toLowerCase()
    return !query || [product.name, product.hsn, product.code]
      .some(value => String(value || '').toLowerCase().includes(query))
  })

  const resetForm = () => {
    setForm({ name: '', hsn: '', purchasePrice: '', sellingPrice: '', stock: '' })
    setIsAdding(false)
    setEditId(null)
  }

  const handleSubmit = async () => {
    const purchasePrice = Number(form.purchasePrice)
    const sellingPrice = Number(form.sellingPrice)
    const stock = Number(form.stock)
    if (
      !form.name.trim() ||
      form.purchasePrice === '' || !Number.isFinite(purchasePrice) || purchasePrice <= 0 ||
      form.sellingPrice === '' || !Number.isFinite(sellingPrice) || sellingPrice <= 0 ||
      form.stock === '' || !Number.isFinite(stock) || stock < 0 || (!editId && stock <= 0)
    ) {
      setMessage({ type: 'error', text: 'Enter a product name, valid purchase and selling prices, and a quantity greater than zero.' })
      return
    }

    try {
      const product = {
        ...form,
        name: form.name.trim(),
        purchasePrice,
        sellingPrice,
        price: sellingPrice,
        stock,
      }
      if (editId) {
        await store.updateProduct(editId, product)
        setMessage({ type: 'success', text: 'Product updated successfully' })
      } else {
        await store.addProduct(product)
        setMessage({ type: 'success', text: 'Product added successfully' })
      }
      resetForm()
      setTimeout(() => setMessage(null), 2000)
    } catch (err) {
      setMessage({ type: 'error', text: err.message })
    }
  }

  const handleEdit = (product) => {
    setForm({
      ...product,
      purchasePrice: product.purchasePrice ?? product.price ?? '',
      sellingPrice: product.sellingPrice ?? product.price ?? '',
      stock: product.stock ?? '',
    })
    setEditId(product.id)
    setIsAdding(true)
  }

  const handleDelete = async () => {
    if (!productToDelete || deletingProduct) return

    setDeletingProduct(true)
    try {
      await store.deleteProduct(productToDelete.id)
      setProductToDelete(null)
      setMessage({ type: 'success', text: 'Product deleted successfully' })
      setTimeout(() => setMessage(null), 2000)
    } catch (err) {
      setMessage({ type: 'error', text: err.message })
    } finally {
      setDeletingProduct(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
          <h2 className="text-lg font-bold text-gray-900">Products & Inventory</h2>
          <label className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={productSearch}
              onChange={event => setProductSearch(event.target.value)}
              placeholder="Search products..."
              aria-label="Search products by name or HSN"
              className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
            />
          </label>
        </div>
        <button
          onClick={() => setIsAdding(!isAdding)}
          className="flex items-center gap-2 px-4 py-2 bg-sky-600 text-white rounded hover:bg-sky-700"
        >
          <Plus className="w-4 h-4" />
          Add Product
        </button>
      </div>

      {/* Messages */}
      {message && (
        <div
          className={`p-4 rounded-lg flex items-center gap-3 ${
            message.type === 'error' ? 'bg-red-50 border border-red-200' : 'bg-green-50 border border-green-200'
          }`}
        >
          <AlertCircle className={`w-5 h-5 ${message.type === 'error' ? 'text-red-600' : 'text-green-600'}`} />
          <p className={`text-sm ${message.type === 'error' ? 'text-red-800' : 'text-green-800'}`}>
            {message.text}
          </p>
        </div>
      )}

      {/* Add/Edit Form */}
      {isAdding && (
        <div className="bg-white border rounded-lg p-4 space-y-4">
          <h3 className="font-semibold text-gray-900">{editId ? 'Edit Product' : 'Add New Product'}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Product Name</label>
              <input
                type="text"
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-sky-500"
                placeholder="e.g., Widget A"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">HSN Code</label>
              <input
                type="text"
                value={form.hsn}
                onChange={e => setForm({ ...form, hsn: e.target.value })}
                className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-sky-500"
                placeholder="e.g., 1234"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Purchase Price (₹)</label>
              <input
                type="number"
                value={form.purchasePrice}
                onChange={e => setForm({ ...form, purchasePrice: e.target.value })}
                className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-sky-500"
                placeholder="Required"
                min="0.01"
                step="0.01"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Selling Price (₹)</label>
              <input
                type="number"
                value={form.sellingPrice}
                onChange={e => setForm({ ...form, sellingPrice: e.target.value })}
                className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-sky-500"
                placeholder="Required"
                min="0.01"
                step="0.01"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Quantity in Stock</label>
              <input
                type="number"
                value={form.stock}
                onChange={e => setForm({ ...form, stock: e.target.value })}
                className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-sky-500"
                placeholder="Required"
                min={editId ? '0' : '0.01'}
                step="0.01"
                required
              />
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleSubmit}
              className="px-4 py-2 bg-sky-600 text-white rounded hover:bg-sky-700"
            >
              {editId ? 'Update' : 'Add'} Product
            </button>
            <button
              onClick={resetForm}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Products Table */}
      <div className="bg-white border rounded-lg overflow-hidden">
        <div className="overflow-x-auto"><table className="min-w-[750px] w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b">
              <th className="px-4 py-3 text-left font-semibold text-gray-700">Name</th>
              <th className="px-4 py-3 text-left font-semibold text-gray-700">HSN</th>
              <th className="px-4 py-3 text-right font-semibold text-gray-700">Purchase Price</th>
              <th className="px-4 py-3 text-right font-semibold text-gray-700">Selling Price</th>
              <th className="px-4 py-3 text-center font-semibold text-gray-700">Stock</th>
              <th className="px-4 py-3 text-right font-semibold text-gray-700">Value</th>
              <th className="px-4 py-3 text-center font-semibold text-gray-700">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredProducts.length === 0 ? (
              <tr>
                <td colSpan="7" className="px-4 py-8 text-center text-gray-500">
                  {store.products.length === 0
                    ? 'No products yet. Add one to get started.'
                    : 'No products match your search.'}
                </td>
              </tr>
            ) : (
              filteredProducts.map(product => (
                <tr key={product.id} className="border-b hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{product.name}</td>
                  <td className="px-4 py-3 text-gray-600">{product.hsn}</td>
                  <td className="px-4 py-3 text-right">₹{toNumber(product.purchasePrice || product.price).toFixed(2)}</td>
                  <td className="px-4 py-3 text-right">₹{toNumber(product.sellingPrice || product.price).toFixed(2)}</td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`px-2 py-1 rounded text-xs font-medium ${
                        toNumber(product.stock) > 20
                          ? 'bg-green-100 text-green-700'
                          : toNumber(product.stock) > 10
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {toNumber(product.stock)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-gray-600">
                    ₹{toNumber(toNumber(product.sellingPrice || product.price) * toNumber(product.stock)).toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => handleEdit(product)}
                        className="text-blue-600 hover:text-blue-900 transition"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setProductToDelete(product)}
                        aria-label={`Delete ${product.name}`}
                        className="text-red-600 hover:text-red-900 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table></div>
      </div>

      <DeleteConfirmModal
        isOpen={Boolean(productToDelete)}
        title="Delete this product?"
        description="Are you sure you want to delete"
        itemName={productToDelete?.name}
        confirmText="Delete product"
        loading={deletingProduct}
        error={message?.type === 'error' ? message.text : ''}
        onCancel={() => setProductToDelete(null)}
        onConfirm={handleDelete}
      />

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border rounded-lg p-4">
          <p className="text-xs text-gray-600 font-medium">Total Products</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{store.products.length}</p>
        </div>
        <div className="bg-white border rounded-lg p-4">
          <p className="text-xs text-gray-600 font-medium">Total Units</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">
            {store.products.reduce((s, p) => s + toNumber(p.stock), 0)}
          </p>
        </div>
        <div className="bg-white border rounded-lg p-4">
          <p className="text-xs text-gray-600 font-medium">Inventory Value</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">
            ₹{toNumber(store.products.reduce((s, p) => s + toNumber(p.sellingPrice || p.price) * toNumber(p.stock), 0)).toFixed(0)}
          </p>
        </div>
        <div className="bg-white border rounded-lg p-4">
          <p className="text-xs text-gray-600 font-medium">Low Stock Items</p>
          <p className="text-2xl font-bold text-red-600 mt-1">
            {store.getLowStockProducts().length}
          </p>
        </div>
      </div>
    </div>
  )
}
