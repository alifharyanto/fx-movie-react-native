import * as Network from 'expo-network';

/**
 * Hook deteksi status koneksi internet real-time lintas platform (expo-network).
 * Mengembalikan `true` saat online atau saat status awal belum selesai terbaca.
 */
export function useIsOnline(): boolean {
  const networkState = Network.useNetworkState();
  if (networkState.isConnected === undefined) return true;
  if (networkState.isInternetReachable === false) return false;
  return Boolean(networkState.isConnected);
}
