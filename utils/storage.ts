import { PhotoData } from '../types';

const DB_NAME = 'techo-collager';
const DB_VERSION = 1;
const BLOB_STORE = 'blobs';
const META_KEY = 'techo-collager-photos';
const PRESET_KEY = 'techo-collager-preset';

type PhotoMeta = Omit<PhotoData, 'file' | 'imageUrl'>;

let dbPromise: Promise<IDBDatabase> | null = null;
const persistedFiles = new Map<string, Blob>();

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => req.result.createObjectStore(BLOB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

export async function persistPhotos(photos: Map<string, PhotoData>): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(BLOB_STORE, 'readwrite');
  const store = tx.objectStore(BLOB_STORE);

  const meta: Record<string, PhotoMeta> = {};
  const activeIds = new Set<string>();
  for (const [id, photo] of photos) {
    if (!photo.imageUrl) continue;
    activeIds.add(id);
    if (photo.file && persistedFiles.get(id) !== photo.file) {
      store.put(photo.file, id);
      persistedFiles.set(id, photo.file);
    }
    const { file: _f, imageUrl: _u, ...rest } = photo;
    meta[id] = rest;
  }

  for (const id of persistedFiles.keys()) {
    if (!activeIds.has(id)) {
      store.delete(id);
      persistedFiles.delete(id);
    }
  }

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  localStorage.setItem(META_KEY, JSON.stringify(meta));
}

export async function restorePhotos(): Promise<Map<string, PhotoData>> {
  const metaStr = localStorage.getItem(META_KEY);
  if (!metaStr) return new Map();

  let meta: Record<string, PhotoMeta>;
  try { meta = JSON.parse(metaStr); } catch { return new Map(); }

  const db = await openDB();
  const tx = db.transaction(BLOB_STORE, 'readonly');
  const store = tx.objectStore(BLOB_STORE);

  const result = new Map<string, PhotoData>();
  await Promise.all(
    Object.entries(meta).map(([id, data]) =>
      new Promise<void>((resolve) => {
        const req = store.get(id);
        req.onsuccess = () => {
          const blob: Blob | undefined = req.result;
          if (blob) {
            persistedFiles.set(id, blob);
            result.set(id, {
              ...data,
              file: blob instanceof File ? blob : new File([blob], 'image'),
              imageUrl: URL.createObjectURL(blob),
            });
          }
          resolve();
        };
        req.onerror = () => resolve();
      })
    )
  );

  return result;
}

export function savePresetId(id: string): void {
  localStorage.setItem(PRESET_KEY, id);
}

export function loadPresetId(): string | null {
  return localStorage.getItem(PRESET_KEY);
}
