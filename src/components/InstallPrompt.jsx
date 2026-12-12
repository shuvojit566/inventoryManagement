import { useEffect, useRef, useState } from 'react'
import { Download, X } from 'lucide-react'
import { registerSW } from 'virtual:pwa-register'

const DISMISSED_KEY = 'easyinventory-install-prompt-dismissed'

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches
}

export default function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState(null)
  const [needRefresh, setNeedRefresh] = useState(false)
  const [actionError, setActionError] = useState('')
  const updateServiceWorker = useRef(null)
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.localStorage.getItem(DISMISSED_KEY) === 'true'
    } catch (error) {
      console.warn('Could not read the install prompt preference.', error)
      return false
    }
  })

  useEffect(() => {
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      updateServiceWorker.current = registerSW({
        immediate: true,
        onNeedRefresh: () => setNeedRefresh(true),
      })
    }

    const handleBeforeInstallPrompt = event => {
      event.preventDefault()
      setInstallEvent(event)
    }
    const handleAppInstalled = () => setInstallEvent(null)

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  const install = async () => {
    if (!installEvent) return

    try {
      await installEvent.prompt()
      await installEvent.userChoice
      setInstallEvent(null)
      setActionError('')
    } catch (error) {
      console.error('Could not start the app installation prompt.', error)
      setActionError('Installation could not start. Try your browser menu.')
    }
  }

  const update = async () => {
    try {
      if (updateServiceWorker.current) {
        await updateServiceWorker.current(true)
      }
    } catch (error) {
      console.error('Could not apply the app update.', error)
      setActionError('The update could not be applied. Please reload the app.')
    }
  }

  const dismiss = () => {
    if (needRefresh) {
      setNeedRefresh(false)
      return
    }

    setDismissed(true)
    try {
      window.localStorage.setItem(DISMISSED_KEY, 'true')
    } catch (error) {
      console.warn('Could not save the install prompt preference.', error)
    }
  }

  const showInstall = installEvent && !dismissed && !isStandalone()
  if (!needRefresh && !showInstall) return null

  return (
    <aside className="pwa-install-prompt" aria-label={needRefresh ? 'Update EasyInventory' : 'Install EasyInventory'}>
      <div className="pwa-install-copy">
        <strong>{needRefresh ? 'Update EasyInventory' : 'Install EasyInventory'}</strong>
        <span aria-live="polite">
          {actionError || (needRefresh ? 'A new version is ready to install.' : 'Open your inventory faster from your home screen.')}
        </span>
      </div>
      <button type="button" className="pwa-install-button" onClick={needRefresh ? update : install}>
        {needRefresh ? 'Update' : <><Download size={16} aria-hidden="true" />Install</>}
      </button>
      <button
        type="button"
        className="pwa-install-dismiss"
        onClick={dismiss}
        aria-label="Dismiss install prompt"
      >
        <X size={18} aria-hidden="true" />
      </button>
    </aside>
  )
}
