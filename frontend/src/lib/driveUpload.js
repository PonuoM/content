// Direct-to-Drive resumable upload client.
// Talks to /backend/content/drive.php which brokers a Google resumable session
// using the server's refresh token; the file bytes are PUT straight to Google
// (they never pass through our host).

const API_BASE = '/backend'

async function postJson(url, body) {
  const res = await fetch(`${API_BASE}${url}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json()
  if (!res.ok || data.error) throw new Error(data.error || 'เกิดข้อผิดพลาด')
  return data
}

/** Is server-side Drive configured? (decides direct vs host fallback) */
export async function driveConfigured() {
  try {
    const res = await fetch(`${API_BASE}/content/drive.php?action=status`, { credentials: 'include' })
    const data = await res.json()
    return !!data?.data?.configured
  } catch {
    return false
  }
}

/**
 * Resumable direct upload: init -> PUT bytes to Google -> finalize.
 * @param {File} file
 * @param {(fraction:number)=>void} [onProgress] 0..1
 * @returns {Promise<{driveFileId:string, driveViewLink:string, thumb?:string, embed?:string}>}
 */
export async function uploadToDrive(file, onProgress) {
  // 1) Ask the server to open a resumable session
  const init = await postJson('/content/drive.php?action=init', {
    name: file.name,
    mime: file.type || 'application/octet-stream',
    size: file.size,
  })
  const sessionUri = init?.data?.session_uri
  if (!sessionUri) throw new Error('เริ่ม upload session ไม่สำเร็จ')

  // 2) PUT the bytes straight to Google (XHR so we get upload progress)
  const fileId = await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', sessionUri, true)
    if (file.type) xhr.setRequestHeader('Content-Type', file.type)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total)
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText)
          if (data.id) resolve(data.id)
          else reject(new Error('Google ไม่ได้คืน file id'))
        } catch {
          reject(new Error('อ่าน response จาก Google ไม่ได้'))
        }
      } else {
        reject(new Error(`อัปโหลดไป Drive ล้มเหลว (HTTP ${xhr.status})`))
      }
    }
    xhr.onerror = () => reject(new Error('เชื่อมต่อ Google Drive ไม่ได้ (network/CORS)'))
    xhr.send(file)
  })

  // 3) Finalize: set "anyone with link can view" + collect links
  const fin = await postJson('/content/drive.php?action=finalize', { file_id: fileId })
  const links = fin?.data || {}
  return {
    driveFileId: fileId,
    driveViewLink: links.view || `https://drive.google.com/file/d/${fileId}/view`,
    thumb: links.thumb,
    embed: links.embed,
  }
}
