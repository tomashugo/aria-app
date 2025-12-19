import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, AppStateStatus } from "react-native";
import { useAuth } from "../contexts/AuthContext";
import { syncService } from "../services/sync-service";
import { useNetworkStatus } from "./use-network-status";

export interface SyncStatus {
  pendingOrders: number;
  pendingLocations: number;
  isSyncing: boolean;
  lastSyncAt: string | null;
  lastSyncResult: {
    ordersSuccess: number;
    ordersFailed: number;
    locationsSuccess: number;
    locationsFailed: number;
  } | null;
}

export interface UseSyncManagerReturn {
  syncStatus: SyncStatus;
  syncNow: () => Promise<void>;
  isOnline: boolean;
}

// Intervalo mínimo entre sincronizações automáticas (30 segundos)
const MIN_SYNC_INTERVAL = 30 * 1000;

// Backoff exponencial para retry
const getRetryDelay = (retryCount: number): number => {
  return Math.min(1000 * Math.pow(2, retryCount), 30000); // Max 30 segundos
};

export function useSyncManager(): UseSyncManagerReturn {
  const { user, isAuthenticated } = useAuth();
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    pendingOrders: 0,
    pendingLocations: 0,
    isSyncing: false,
    lastSyncAt: null,
    lastSyncResult: null,
  });

  const isSyncingRef = useRef(false);
  const lastSyncTimeRef = useRef<number>(0);
  const retryCountRef = useRef(0);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Função para atualizar contagem de pendentes
  const updatePendingCount = useCallback(async () => {
    try {
      const counts = await syncService.getPendingCount();
      setSyncStatus((prev) => ({
        ...prev,
        pendingOrders: counts.orders,
        pendingLocations: counts.locations,
      }));
    } catch (error) {
      console.warn("Erro ao atualizar contagem de pendentes:", error);
    }
  }, []);

  // Função principal de sincronização
  const performSync = useCallback(async (): Promise<boolean> => {
    if (!isAuthenticated || !user?.accessToken) {
      return false;
    }

    if (isSyncingRef.current) {
      return false;
    }

    // Verificar intervalo mínimo entre sincronizações
    const now = Date.now();
    if (now - lastSyncTimeRef.current < MIN_SYNC_INTERVAL) {
      return false;
    }

    isSyncingRef.current = true;
    setSyncStatus((prev) => ({ ...prev, isSyncing: true }));

    try {
      // Processar fila de ordens
      const ordersResult = await syncService.processQueue();

      // Processar localizações pendentes
      const locationsResult = await syncService.processPendingLocations(user.accessToken);

      lastSyncTimeRef.current = Date.now();
      retryCountRef.current = 0;

      // Atualizar contagem
      const counts = await syncService.getPendingCount();

      setSyncStatus({
        pendingOrders: counts.orders,
        pendingLocations: counts.locations,
        isSyncing: false,
        lastSyncAt: new Date().toISOString(),
        lastSyncResult: {
          ordersSuccess: ordersResult.success,
          ordersFailed: ordersResult.failed,
          locationsSuccess: locationsResult.success,
          locationsFailed: locationsResult.failed,
        },
      });

      // Retornar se houve falhas para decidir retry
      return ordersResult.failed === 0 && locationsResult.failed === 0;
    } catch (error) {
      console.warn("Erro durante sincronização:", error);
      setSyncStatus((prev) => ({ ...prev, isSyncing: false }));
      return false;
    } finally {
      isSyncingRef.current = false;
    }
  }, [isAuthenticated, user?.accessToken]);

  // Função de sincronização com retry
  const syncWithRetry = useCallback(async () => {
    const success = await performSync();

    if (!success) {
      retryCountRef.current += 1;
      
      if (retryCountRef.current <= 5) {
        const delay = getRetryDelay(retryCountRef.current);
        
        // Limpar timeout anterior se existir
        if (retryTimeoutRef.current) {
          clearTimeout(retryTimeoutRef.current);
        }
        
        retryTimeoutRef.current = setTimeout(() => {
          syncWithRetry();
        }, delay);
      }
    }
  }, [performSync]);

  // Função pública de sincronização manual
  const syncNow = useCallback(async () => {
    retryCountRef.current = 0;
    lastSyncTimeRef.current = 0; // Permitir sincronização imediata
    await performSync();
  }, [performSync]);

  // Handler para reconexão de rede
  const handleReconnect = useCallback(() => {
    if (isAuthenticated && user?.accessToken) {
      // Pequeno delay para garantir que a rede está estável
      setTimeout(() => {
        syncWithRetry();
      }, 2000);
    }
  }, [isAuthenticated, user?.accessToken, syncWithRetry]);

  // Usar hook de status de rede com callback de reconexão
  const { isOnline } = useNetworkStatus({
    onReconnect: handleReconnect,
  });

  // Atualizar contagem ao montar e quando autenticação muda
  useEffect(() => {
    if (isAuthenticated) {
      updatePendingCount();
    } else {
      // Limpar estado quando deslogado
      setSyncStatus({
        pendingOrders: 0,
        pendingLocations: 0,
        isSyncing: false,
        lastSyncAt: null,
        lastSyncResult: null,
      });
    }
  }, [isAuthenticated, updatePendingCount]);

  // Sincronizar quando app volta para foreground
  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === "active" && isOnline && isAuthenticated) {
        // Atualizar contagem e tentar sincronizar
        updatePendingCount();
        
        // Sincronizar se houver itens pendentes
        syncService.getPendingCount().then((counts) => {
          if (counts.orders > 0 || counts.locations > 0) {
            syncWithRetry();
          }
        });
      }
    };

    const subscription = AppState.addEventListener("change", handleAppStateChange);
    
    return () => {
      subscription.remove();
      
      // Limpar timeout de retry
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
    };
  }, [isOnline, isAuthenticated, updatePendingCount, syncWithRetry]);

  // Sincronização periódica quando online (a cada 5 minutos)
  useEffect(() => {
    if (!isOnline || !isAuthenticated) {
      return;
    }

    const interval = setInterval(() => {
      syncService.getPendingCount().then((counts) => {
        if (counts.orders > 0 || counts.locations > 0) {
          performSync();
        }
      });
    }, 5 * 60 * 1000);

    return () => {
      clearInterval(interval);
    };
  }, [isOnline, isAuthenticated, performSync]);

  return {
    syncStatus,
    syncNow,
    isOnline,
  };
}



