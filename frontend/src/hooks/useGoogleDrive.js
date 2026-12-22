import { useState, useCallback, useRef, useEffect } from 'react'

// Same credentials as voicecall project
const GDRIVE_CONFIG = {
  API_KEY: 'AIzaSyCCIywRsoHuBzVTm-B-FA8N7VzAcECIEBE',
  CLIENT_ID: '192246000468-u63sfd4pkf9bm63uhao6q9u7an28qiqd.apps.googleusercontent.com',
  SCOPES: 'https://www.googleapis.com/auth/drive.file',
  // Folder IDs in user's personal Drive (shared with SA)
  IMAGES_FOLDER_ID: '1_HnrGlpz-foq5UxTBsknOVUKnG-GbJAV',
  VIDEOS_FOLDER_ID: '1qL5LW2Rkb1iD0GGGKh9KGlD2-H4KjGct',
}

export function useGoogleDrive() {
  const [accessToken, setAccessToken] = useState(null)
  const [isConnected, setIsConnected] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [connectedEmail, setConnectedEmail] = useState(null)
  const tokenClientRef = useRef(null)
  const gisReadyRef = useRef(false)

  // Initialize GIS token client
  useEffect(() => {
    // 1. Inject GIS Script if missing
    if (!document.querySelector('script[src="https://accounts.google.com/gsi/client"]')) {
      const script = document.createElement('script')
      script.src = "https://accounts.google.com/gsi/client"
      script.async = true
      script.defer = true
      document.body.appendChild(script)
    }

    // 2. Wait for it to load
    const initGIS = () => {
      if (!window.google?.accounts?.oauth2) {
        // GIS not loaded yet, retry
        setTimeout(initGIS, 500)
        return
      }
      gisReadyRef.current = true
      tokenClientRef.current = window.google.accounts.oauth2.initTokenClient({
        client_id: GDRIVE_CONFIG.CLIENT_ID,
        scope: GDRIVE_CONFIG.SCOPES,
        callback: (resp) => {
          if (resp.error) {
            console.error('Google OAuth error:', resp)
            return
          }
          setAccessToken(resp.access_token)
          setIsConnected(true)

          // Fetch user email from token
          fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: { Authorization: `Bearer ${resp.access_token}` },
          })
            .then(r => r.json())
            .then(info => {
              if (info.email) setConnectedEmail(info.email)
            })
            .catch(() => { })
        },
      })
    }
    initGIS()
  }, [])

  // Request OAuth consent (manual connect)
  const connect = useCallback((loginHint) => {
    if (tokenClientRef.current) {
      const opts = { prompt: 'consent' }
      if (loginHint) opts.login_hint = loginHint
      tokenClientRef.current.requestAccessToken(opts)
    }
  }, [])

  // Auto-connect silently (for linked Gmail — no popup if previously granted)
  const autoConnect = useCallback((gmail) => {
    if (!tokenClientRef.current || isConnected) return

    // Wait for GIS to be ready
    const tryConnect = () => {
      if (!gisReadyRef.current) {
        setTimeout(tryConnect, 500)
        return
      }
      // Re-init with login_hint for silent token
      tokenClientRef.current = window.google.accounts.oauth2.initTokenClient({
        client_id: GDRIVE_CONFIG.CLIENT_ID,
        scope: GDRIVE_CONFIG.SCOPES,
        login_hint: gmail,
        callback: (resp) => {
          if (resp.error) {
            console.error('Auto-connect failed:', resp)
            return
          }
          setAccessToken(resp.access_token)
          setIsConnected(true)
          setConnectedEmail(gmail)
        },
      })
      tokenClientRef.current.requestAccessToken({ prompt: '' })
    }
    tryConnect()
  }, [isConnected])

  // Disconnect
  const disconnect = useCallback(() => {
    if (accessToken) {
      window.google.accounts.oauth2.revoke(accessToken, () => { })
    }
    setAccessToken(null)
    setIsConnected(false)
    setConnectedEmail(null)
  }, [accessToken])

  // Upload file to Google Drive
  const uploadToDrive = useCallback(async (file) => {
    if (!accessToken) throw new Error('ยังไม่ได้เชื่อมต่อ Google Drive')

    setUploading(true)
    try {
      const isVideo = file.type.startsWith('video')
      const folderId = isVideo ? GDRIVE_CONFIG.VIDEOS_FOLDER_ID : GDRIVE_CONFIG.IMAGES_FOLDER_ID

      const metadata = {
        name: file.name,
        parents: [folderId],
      }

      const form = new FormData()
      form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }))
      form.append('file', file)

      const res = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,webContentLink',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}` },
          body: form,
        }
      )

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData?.error?.message || `Upload failed: ${res.status}`)
      }

      const data = await res.json()

      // Make file publicly viewable
      await fetch(`https://www.googleapis.com/drive/v3/files/${data.id}/permissions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role: 'reader', type: 'anyone' }),
      })

      return {
        driveFileId: data.id,
        driveViewLink: data.webViewLink || `https://drive.google.com/file/d/${data.id}/view`,
        directLink: `https://drive.google.com/uc?id=${data.id}&export=view`,
        thumbnailLink: `https://drive.google.com/thumbnail?id=${data.id}&sz=w400`,
      }
    } finally {
      setUploading(false)
    }
  }, [accessToken])

  return {
    isConnected,
    uploading,
    connectedEmail,
    accessToken,
    connect,
    autoConnect,
    disconnect,
    uploadToDrive,
  }
}
