const DB_NAME = 'wg_yard_journal_db_v1';
const STORE_NAME = 'kv_store';

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

export async function idbGet(key) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function idbSet(key, value) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(value, key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
    return true;
  } catch {
    return false;
  }
}

export async function idbDelete(key) {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
    return true;
  } catch {
    return false;
  }
}

export async function idbClear() {
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.clear();
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
    return true;
  } catch {
    return false;
  }
}

export function readLocalStorageJSON(lsKey) {
  try {
    const raw = localStorage.getItem(lsKey);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function writeLocalStorageJSON(lsKey, value) {
  try {
    localStorage.setItem(lsKey, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export async function persistCollection(idbKey, lsKey, value) {
  const lsOk = writeLocalStorageJSON(lsKey, value);
  const idbOk = await idbSet(idbKey, value);
  return { lsOk, idbOk, saved: lsOk || idbOk };
}

export async function loadCollection(idbKey, lsKey, fallback) {
  const fromIdb = await idbGet(idbKey);
  if (Array.isArray(fromIdb) && fromIdb.length > 0) {
    // Sync back to localStorage if space allows
    writeLocalStorageJSON(lsKey, fromIdb);
    return fromIdb.filter(Boolean);
  }
  const fromLs = readLocalStorageJSON(lsKey);
  if (Array.isArray(fromLs) && fromLs.length > 0) {
    // Migrate localStorage data into IndexedDB
    await idbSet(idbKey, fromLs);
    return fromLs.filter(Boolean);
  }
  if (Array.isArray(fromIdb)) {
    return fromIdb;
  }
  if (Array.isArray(fromLs)) {
    return fromLs;
  }
  return fallback;
}

/**
 * Compresses an uploaded image file using an offscreen canvas so photos
 * and passbook scans store reliably in both IndexedDB and localStorage
 * without hitting QuotaExceededError while keeping text crisp.
 */
export function compressImageFile(file, maxDimension = 960, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No file provided'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = (event) => {
      const dataUrl = event.target?.result;
      if (typeof dataUrl !== 'string') {
        reject(new Error('Invalid file data'));
        return;
      }

      const img = new Image();
      img.onerror = () => {
        // Fallback to original data URL if canvas decode isn't supported for this format
        resolve(dataUrl);
      };
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            if (width >= height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/jpeg', quality);
          resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
        } catch {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
