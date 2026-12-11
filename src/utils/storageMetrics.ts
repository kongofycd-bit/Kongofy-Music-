export interface StorageMetricSnapshot {
  kongofyBytes: number;
  kongofyKeysCount: number;
}

const PRESERVED_KEYS = new Set([
  'kongofy_language',
  'kongofy_device_session_id',
  'kongofy_prefs_v1',
]);

export function calculateKongofyStorageUsage(
  storage: Pick<Storage, 'length' | 'key' | 'getItem'> | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : undefined,
  prefix = 'kongofy_',
): StorageMetricSnapshot {
  if (!storage) {
    return { kongofyBytes: 0, kongofyKeysCount: 0 };
  }
  let kongofyBytes = 0;
  let kongofyKeysCount = 0;
  for (let i = 0; i < storage.length; i += 1) {
    const k = storage.key(i);
    if (!k || !k.startsWith(prefix)) continue;
    const val = storage.getItem(k) || '';
    // Approximate UTF-16 storage cost in bytes
    kongofyBytes += (k.length + val.length) * 2;
    kongofyKeysCount += 1;
  }
  return { kongofyBytes, kongofyKeysCount };
}

export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 Ko';
  if (bytes < 1024) return `${bytes} o`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} Ko`;
  return `${(kb / 1024).toFixed(2)} Mo`;
}

export function clearNonEssentialKongofyCache(
  storage: Pick<Storage, 'length' | 'key' | 'removeItem'> | undefined = typeof window !== 'undefined'
    ? window.localStorage
    : undefined,
): number {
  if (!storage) return 0;
  const toRemove: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const k = storage.key(i);
    if (!k || !k.startsWith('kongofy_') || PRESERVED_KEYS.has(k)) continue;
    toRemove.push(k);
  }
  for (const key of toRemove) {
    storage.removeItem(key);
  }
  return toRemove.length;
}
