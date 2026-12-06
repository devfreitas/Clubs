import { useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';

/** true enquanto houver conexão (otimista até o primeiro resultado). */
export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const unsub = NetInfo.addEventListener((s) => {
      setOnline(s.isConnected !== false && s.isInternetReachable !== false);
    });
    return unsub;
  }, []);
  return online;
}
