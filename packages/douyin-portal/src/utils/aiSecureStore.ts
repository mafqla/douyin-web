const DB_NAME = 'ai-douyin-secure-store'
const DB_VERSION = 1
const STORE_NAME = 'crypto-keys'
const CRYPTO_KEY_ID = 'api-key-aes-gcm'
const CIPHER_PREFIX = 'enc:v1:'

let keyPromise: Promise<CryptoKey | null> | null = null

export const isEncryptedSecret = (value: unknown): value is string =>
  typeof value === 'string' && value.startsWith(CIPHER_PREFIX)

export const isSecureStorageAvailable = () => {
  if (typeof window === 'undefined') return false
  if (!window.crypto?.subtle || typeof indexedDB === 'undefined') return false
  return true
}

const openKeyDb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('IndexedDB is blocked'))
  })

const readStoredKey = async (): Promise<CryptoKey | null> => {
  const db = await openKeyDb()
  try {
    return await new Promise<CryptoKey | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const request = tx.objectStore(STORE_NAME).get(CRYPTO_KEY_ID)
      request.onsuccess = () => {
        const value = request.result
        resolve(value instanceof CryptoKey ? value : null)
      }
      request.onerror = () => reject(request.error)
    })
  } finally {
    db.close()
  }
}

const writeNewKey = async (key: CryptoKey) => {
  const db = await openKeyDb()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(key, CRYPTO_KEY_ID)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

const loadOrCreateKey = async (): Promise<CryptoKey | null> => {
  if (!isSecureStorageAvailable()) return null
  const existing = await readStoredKey()
  if (existing) return existing
  const key = await window.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
  await writeNewKey(key)
  return key
}

const getCryptoKey = () => {
  if (!keyPromise) {
    keyPromise = loadOrCreateKey().catch(() => null)
  }
  return keyPromise
}

const bytesToBase64 = (bytes: Uint8Array) => {
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...chunk)
  }
  return btoa(binary)
}

const base64ToBytes = (value: string) => {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

/**
 * 使用 AES-GCM 256 加密密钥；加密密钥本身以不可导出 CryptoKey 形式保存在 IndexedDB。
 * 返回值格式为 enc:v1:<iv>.<cipher>，无法使用时返回 null（调用方不得回退写入明文）。
 */
export const encryptSecret = async (plainText: string): Promise<string | null> => {
  const value = plainText.trim()
  if (!value) return ''
  if (!isSecureStorageAvailable()) return null
  try {
    const key = await getCryptoKey()
    if (!key) return null
    const iv = window.crypto.getRandomValues(new Uint8Array(12))
    const encrypted = await window.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      new TextEncoder().encode(value)
    )
    return `${CIPHER_PREFIX}${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(encrypted))}`
  } catch {
    return null
  }
}

export const decryptSecret = async (payload: string): Promise<string | null> => {
  if (!isEncryptedSecret(payload)) return null
  if (!isSecureStorageAvailable()) return null
  const [ivPart, dataPart] = payload.slice(CIPHER_PREFIX.length).split('.')
  if (!ivPart || !dataPart) return null
  try {
    const key = await getCryptoKey()
    if (!key) return null
    const plainBuffer = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(ivPart) },
      key,
      base64ToBytes(dataPart)
    )
    return new TextDecoder().decode(plainBuffer)
  } catch {
    return null
  }
}
