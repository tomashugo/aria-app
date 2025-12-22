import NetInfo, { NetInfoState } from "@react-native-community/netinfo";
import { useEffect, useState, useCallback, useRef } from "react";

export interface NetworkStatus {
  isOnline: boolean;
  isConnected: boolean;
  type: string | null;
}

export interface UseNetworkStatusOptions {
  onReconnect?: () => void;
}

export function useNetworkStatus(options: UseNetworkStatusOptions = {}): NetworkStatus {
  const { onReconnect } = options;
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>({
    isOnline: true,
    isConnected: true,
    type: null,
  });
  
  const wasOfflineRef = useRef(false);
  const onReconnectRef = useRef(onReconnect);
  
  // Manter referência atualizada do callback
  useEffect(() => {
    onReconnectRef.current = onReconnect;
  }, [onReconnect]);

  const handleNetworkChange = useCallback((state: NetInfoState) => {
    const isConnected = state.isConnected ?? false;
    const isOnline = state.isInternetReachable ?? isConnected;
    
    setNetworkStatus({
      isOnline,
      isConnected,
      type: state.type,
    });

    // Detectar reconexão
    if (wasOfflineRef.current && isOnline) {
      // Voltou online
      if (onReconnectRef.current) {
        onReconnectRef.current();
      }
    }

    wasOfflineRef.current = !isOnline;
  }, []);

  useEffect(() => {
    // Verificar estado inicial
    NetInfo.fetch().then((state) => {
      handleNetworkChange(state);
    });

    // Subscrever para mudanças
    const unsubscribe = NetInfo.addEventListener(handleNetworkChange);

    return () => {
      unsubscribe();
    };
  }, [handleNetworkChange]);

  return networkStatus;
}

/**
 * Hook simplificado que retorna apenas se está online
 */
export function useIsOnline(): boolean {
  const { isOnline } = useNetworkStatus();
  return isOnline;
}




