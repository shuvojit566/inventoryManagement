import React, { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import InstallPrompt from './components/InstallPrompt'
import useStore from './store/useStore'
import './styles/index.css'

function Root() {
  useEffect(() => {
    const currentUser = useStore.getState().restoreSession()
    if (currentUser) {
      useStore.getState().initStore()
    }
  }, [])

  return (
    <BrowserRouter>
      <App />
      <InstallPrompt />
    </BrowserRouter>
  )
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
)
