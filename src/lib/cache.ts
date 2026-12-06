import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'cenaculum.cache.';

/** Guarda a última resposta boa para ler sem internet. */
export async function cacheSet(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), value }));
  } catch {}
}

export async function cacheGet<T>(key: string): Promise<{ value: T; at: number } | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    if (!raw) return null;
    return JSON.parse(raw) as { value: T; at: number };
  } catch {
    return null;
  }
}

/** Apaga todo o cache (ao sair da conta). */
export async function cacheClear(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith(PREFIX)));
  } catch {}
}
