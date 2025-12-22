import React, { useCallback, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useBdi } from "@/contexts/BdiContext";
import { useSyncManager } from "@/hooks/use-sync-manager";
import { syncService } from "@/services/sync-service";

/**
 * Mantém a sincronização offline rodando em background enquanto o app estiver aberto,
 * independentemente da tela atual (Home/Mapa/Perfil).
 */
export function AutoSyncRunner() {
  const { isAuthenticated } = useAuth();
  const { loadServiceBasketToday } = useBdi();

  const handleSyncComplete = useCallback(() => {
    loadServiceBasketToday();
  }, [loadServiceBasketToday]);

  const { isOnline, syncNow } = useSyncManager({
    onSyncComplete: handleSyncComplete,
  });

  // Quando voltar online, tentar sincronizar imediatamente se houver itens pendentes
  useEffect(() => {
    if (!isAuthenticated || !isOnline) return;

    syncService.getPendingCount().then((counts) => {
      if (counts.orders > 0 || counts.locations > 0) {
        syncNow();
      }
    });
  }, [isAuthenticated, isOnline, syncNow]);

  return null;
}


