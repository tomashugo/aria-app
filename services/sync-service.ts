import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import { bdiService, Attachment, FinalizeOrderPayload, NotInspectedOrderPayload, CreateMaterialOrderPayload, Order } from "./bdi-service";
import { locationService, LocationPayload } from "./location-service";

// Chave do storage de ordens do BDI
const BDI_STORAGE_KEY = "@aria:bdi_orders";

// Chaves de armazenamento para sincronização
export const SYNC_STORAGE_KEYS = {
  PENDING_SYNC_QUEUE: "@aria:pending_sync_queue",
  SYNCED_IDS: "@aria:synced_ids",
  PENDING_LOCATIONS: "@aria:pending_locations",
};

// Tipos de sincronização
export type SyncItemType = "finalize_order" | "not_inspected" | "location" | "material_order";

// Interface para item pendente de sincronização
export interface PendingSyncItem {
  id: string;
  type: SyncItemType;
  payload: any;
  attachments?: string[]; // URIs de arquivos locais persistidos
  clientSignature?: string; // Base64 da assinatura
  accessToken: string;
  createdAt: string;
  retryCount: number;
  orderId?: string; // ID da ordem para controle de duplicatas
}

// Interface para localização pendente
export interface PendingLocation {
  id: string;
  payload: LocationPayload;
  accessToken: string;
  createdAt: string;
  retryCount: number;
}

// Constantes
const MAX_RETRY_COUNT = 5;
const OFFLINE_ATTACHMENTS_DIR = `${FileSystem.documentDirectory}offline_attachments/`;

// Gerar ID único
const generateUniqueId = (): string => {
  return `${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
};

export const syncService = {
  /**
   * Atualiza o status de uma ordem no cache local após sincronização
   */
  async updateLocalOrderStatus(orderId: string, newStatus: string): Promise<void> {
    try {
      const storedData = await AsyncStorage.getItem(BDI_STORAGE_KEY);
      if (!storedData) return;

      const parsedData = JSON.parse(storedData);
      const orders: Order[] = parsedData.orders || [];
      
      const updatedOrders = orders.map((order: Order) => {
        if (order.id === orderId) {
          return {
            ...order,
            status: {
              ...order.status,
              name: newStatus,
            },
          };
        }
        return order;
      });

      await AsyncStorage.setItem(BDI_STORAGE_KEY, JSON.stringify({
        ...parsedData,
        orders: updatedOrders,
      }));
      
      console.log(`[syncService] Status local atualizado: ${orderId} -> ${newStatus}`);
    } catch (error) {
      console.warn("Erro ao atualizar status local:", error);
    }
  },

  /**
   * Inicializa o diretório de attachments offline
   */
  async initializeOfflineStorage(): Promise<void> {
    try {
      const dirInfo = await FileSystem.getInfoAsync(OFFLINE_ATTACHMENTS_DIR);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(OFFLINE_ATTACHMENTS_DIR, { intermediates: true });
      }
    } catch (error) {
      console.warn("Erro ao inicializar diretório offline:", error);
    }
  },

  /**
   * Copia attachments para armazenamento persistente
   */
  async persistAttachments(attachments: Attachment[]): Promise<string[]> {
    await this.initializeOfflineStorage();
    
    const persistedUris: string[] = [];
    
    for (const attachment of attachments) {
      try {
        const fileName = `${generateUniqueId()}_${attachment.name}`;
        const destUri = `${OFFLINE_ATTACHMENTS_DIR}${fileName}`;
        
        await FileSystem.copyAsync({
          from: attachment.uri,
          to: destUri,
        });
        
        persistedUris.push(destUri);
      } catch (error) {
        console.warn("Erro ao persistir attachment:", error);
        // Continua com os outros attachments
      }
    }
    
    return persistedUris;
  },

  /**
   * Remove attachments persistidos após sincronização
   */
  async cleanupPersistedAttachments(uris: string[]): Promise<void> {
    for (const uri of uris) {
      try {
        const fileInfo = await FileSystem.getInfoAsync(uri);
        if (fileInfo.exists) {
          await FileSystem.deleteAsync(uri, { idempotent: true });
        }
      } catch (error) {
        console.warn("Erro ao limpar attachment:", error);
      }
    }
  },

  /**
   * Obtém a fila de pendentes
   */
  async getPendingQueue(): Promise<PendingSyncItem[]> {
    try {
      const data = await AsyncStorage.getItem(SYNC_STORAGE_KEYS.PENDING_SYNC_QUEUE);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.warn("Erro ao obter fila de pendentes:", error);
      return [];
    }
  },

  /**
   * Salva a fila de pendentes
   */
  async savePendingQueue(queue: PendingSyncItem[]): Promise<void> {
    try {
      await AsyncStorage.setItem(SYNC_STORAGE_KEYS.PENDING_SYNC_QUEUE, JSON.stringify(queue));
    } catch (error) {
      console.warn("Erro ao salvar fila de pendentes:", error);
      throw error;
    }
  },

  /**
   * Obtém IDs já sincronizados
   */
  async getSyncedIds(): Promise<string[]> {
    try {
      const data = await AsyncStorage.getItem(SYNC_STORAGE_KEYS.SYNCED_IDS);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.warn("Erro ao obter IDs sincronizados:", error);
      return [];
    }
  },

  /**
   * Adiciona ID aos sincronizados
   */
  async addSyncedId(id: string): Promise<void> {
    try {
      const syncedIds = await this.getSyncedIds();
      if (!syncedIds.includes(id)) {
        syncedIds.push(id);
        // Manter apenas os últimos 1000 IDs para não crescer indefinidamente
        const trimmedIds = syncedIds.slice(-1000);
        await AsyncStorage.setItem(SYNC_STORAGE_KEYS.SYNCED_IDS, JSON.stringify(trimmedIds));
      }
    } catch (error) {
      console.warn("Erro ao adicionar ID sincronizado:", error);
    }
  },

  /**
   * Verifica se um ID já foi sincronizado
   */
  async isAlreadySynced(id: string): Promise<boolean> {
    const syncedIds = await this.getSyncedIds();
    return syncedIds.includes(id);
  },

  /**
   * Adiciona uma ordem finalizada à fila de pendentes
   */
  async addFinalizeOrderToQueue(
    accessToken: string,
    payload: FinalizeOrderPayload,
    attachments: Attachment[] = [],
    clientSignature?: string
  ): Promise<string> {
    // Verificar se já foi sincronizado
    if (await this.isAlreadySynced(payload.id)) {
      console.log("Ordem já sincronizada, ignorando:", payload.id);
      return payload.id;
    }

    // Persistir attachments
    const persistedAttachments = await this.persistAttachments(attachments);

    const item: PendingSyncItem = {
      id: generateUniqueId(),
      type: "finalize_order",
      payload,
      attachments: persistedAttachments,
      clientSignature,
      accessToken,
      createdAt: new Date().toISOString(),
      retryCount: 0,
      orderId: payload.id,
    };

    const queue = await this.getPendingQueue();
    
    // Verificar se já existe um item pendente para esta ordem
    const existingIndex = queue.findIndex(q => q.orderId === payload.id && q.type === "finalize_order");
    if (existingIndex >= 0) {
      // Limpar attachments antigos e substituir
      await this.cleanupPersistedAttachments(queue[existingIndex].attachments || []);
      queue[existingIndex] = item;
    } else {
      queue.push(item);
    }

    await this.savePendingQueue(queue);
    return item.id;
  },

  /**
   * Adiciona uma ordem não inspecionada à fila de pendentes
   */
  async addNotInspectedToQueue(
    accessToken: string,
    payload: NotInspectedOrderPayload
  ): Promise<string> {
    // Verificar se já foi sincronizado
    if (await this.isAlreadySynced(payload.id)) {
      console.log("Ordem já sincronizada, ignorando:", payload.id);
      return payload.id;
    }

    const item: PendingSyncItem = {
      id: generateUniqueId(),
      type: "not_inspected",
      payload,
      accessToken,
      createdAt: new Date().toISOString(),
      retryCount: 0,
      orderId: payload.id,
    };

    const queue = await this.getPendingQueue();
    
    // Verificar se já existe um item pendente para esta ordem
    const existingIndex = queue.findIndex(q => q.orderId === payload.id && q.type === "not_inspected");
    if (existingIndex >= 0) {
      queue[existingIndex] = item;
    } else {
      queue.push(item);
    }

    await this.savePendingQueue(queue);
    return item.id;
  },

  /**
   * Adiciona um material order à fila de pendentes
   */
  async addMaterialOrderToQueue(
    accessToken: string,
    payload: CreateMaterialOrderPayload
  ): Promise<string> {
    const itemId = `${payload.orderId}_${payload.materialId}`;
    
    // Verificar se já foi sincronizado
    if (await this.isAlreadySynced(itemId)) {
      console.log("Material order já sincronizado, ignorando:", itemId);
      return itemId;
    }

    const item: PendingSyncItem = {
      id: generateUniqueId(),
      type: "material_order",
      payload,
      accessToken,
      createdAt: new Date().toISOString(),
      retryCount: 0,
      orderId: itemId,
    };

    const queue = await this.getPendingQueue();
    queue.push(item);
    await this.savePendingQueue(queue);
    return item.id;
  },

  /**
   * Obtém localizações pendentes
   */
  async getPendingLocations(): Promise<PendingLocation[]> {
    try {
      const data = await AsyncStorage.getItem(SYNC_STORAGE_KEYS.PENDING_LOCATIONS);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.warn("Erro ao obter localizações pendentes:", error);
      return [];
    }
  },

  /**
   * Salva localizações pendentes
   */
  async savePendingLocations(locations: PendingLocation[]): Promise<void> {
    try {
      await AsyncStorage.setItem(SYNC_STORAGE_KEYS.PENDING_LOCATIONS, JSON.stringify(locations));
    } catch (error) {
      console.warn("Erro ao salvar localizações pendentes:", error);
      throw error;
    }
  },

  /**
   * Adiciona localização ao buffer de pendentes
   */
  async addLocationToBuffer(
    accessToken: string,
    payload: LocationPayload
  ): Promise<string> {
    const item: PendingLocation = {
      id: generateUniqueId(),
      payload,
      accessToken,
      createdAt: new Date().toISOString(),
      retryCount: 0,
    };

    const locations = await this.getPendingLocations();
    locations.push(item);
    
    // Limitar buffer a 100 localizações para não crescer indefinidamente
    const trimmedLocations = locations.slice(-100);
    await this.savePendingLocations(trimmedLocations);
    
    return item.id;
  },

  /**
   * Remove um item da fila de pendentes
   */
  async removeFromQueue(itemId: string): Promise<void> {
    const queue = await this.getPendingQueue();
    const item = queue.find(q => q.id === itemId);
    
    if (item) {
      // Limpar attachments se existirem
      if (item.attachments && item.attachments.length > 0) {
        await this.cleanupPersistedAttachments(item.attachments);
      }
    }
    
    const newQueue = queue.filter(q => q.id !== itemId);
    await this.savePendingQueue(newQueue);
  },

  /**
   * Remove uma localização do buffer
   */
  async removeLocationFromBuffer(locationId: string): Promise<void> {
    const locations = await this.getPendingLocations();
    const newLocations = locations.filter(l => l.id !== locationId);
    await this.savePendingLocations(newLocations);
  },

  /**
   * Incrementa contador de retry de um item
   */
  async incrementRetryCount(itemId: string): Promise<boolean> {
    const queue = await this.getPendingQueue();
    const itemIndex = queue.findIndex(q => q.id === itemId);
    
    if (itemIndex >= 0) {
      queue[itemIndex].retryCount += 1;
      
      if (queue[itemIndex].retryCount >= MAX_RETRY_COUNT) {
        // Remover item após máximo de tentativas
        await this.removeFromQueue(itemId);
        return false; // Indica que o item foi removido
      }
      
      await this.savePendingQueue(queue);
      return true;
    }
    
    return false;
  },

  /**
   * Processa um item da fila
   */
  async processSyncItem(item: PendingSyncItem): Promise<boolean> {
    try {
      switch (item.type) {
        case "finalize_order": {
          // Reconstruir attachments a partir dos URIs persistidos
          const attachments: Attachment[] = (item.attachments || []).map((uri, index) => {
            const fileName = uri.split("/").pop() || `attachment_${index}`;
            const isVideo = fileName.match(/\.(mp4|mov|avi)$/i);
            return {
              uri,
              type: isVideo ? "video" : "image",
              name: fileName,
            };
          });

          await bdiService.finalizeOrder(
            item.accessToken,
            item.payload,
            {
              attachments,
              clientSignature: item.clientSignature,
            }
          );
          
          // Atualizar status local de "Finalizado (Pendente Sync)" para "Finalizado"
          if (item.orderId) {
            await this.updateLocalOrderStatus(item.orderId, "Finalizado");
          }
          break;
        }

        case "not_inspected": {
          await bdiService.notInspectedOrder(item.accessToken, item.payload);
          
          // Atualizar status local de "Não Inspecionado (Pendente Sync)" para "Não Inspecionado"
          if (item.orderId) {
            await this.updateLocalOrderStatus(item.orderId, "Não Inspecionado");
          }
          break;
        }

        case "material_order": {
          await bdiService.createMaterialOrder(item.accessToken, item.payload);
          break;
        }

        default:
          console.warn("Tipo de sincronização desconhecido:", item.type);
          return false;
      }

      // Marcar como sincronizado
      if (item.orderId) {
        await this.addSyncedId(item.orderId);
      }

      // Remover da fila
      await this.removeFromQueue(item.id);
      
      return true;
    } catch (error) {
      console.warn("Erro ao processar item de sincronização:", error);
      await this.incrementRetryCount(item.id);
      return false;
    }
  },

  /**
   * Processa localizações pendentes
   */
  async processPendingLocations(accessToken: string): Promise<{ success: number; failed: number }> {
    const locations = await this.getPendingLocations();
    let success = 0;
    let failed = 0;

    for (const location of locations) {
      try {
        // Criar objeto LocationObject compatível
        const locationObject = {
          coords: {
            latitude: location.payload.latitude,
            longitude: location.payload.longitude,
            altitude: null,
            accuracy: null,
            altitudeAccuracy: null,
            heading: null,
            speed: null,
          },
          timestamp: new Date(location.payload.timestamp).getTime(),
        };

        await locationService.sendLocationToBackend(accessToken, locationObject as any);
        await this.removeLocationFromBuffer(location.id);
        success++;
      } catch (error) {
        console.warn("Erro ao sincronizar localização:", error);
        failed++;
      }
    }

    return { success, failed };
  },

  /**
   * Processa toda a fila de pendentes
   */
  async processQueue(): Promise<{ success: number; failed: number }> {
    const queue = await this.getPendingQueue();
    let success = 0;
    let failed = 0;

    // Ordenar por data de criação (mais antigos primeiro)
    const sortedQueue = [...queue].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

    for (const item of sortedQueue) {
      const result = await this.processSyncItem(item);
      if (result) {
        success++;
      } else {
        failed++;
      }
    }

    return { success, failed };
  },

  /**
   * Obtém contagem de itens pendentes
   */
  async getPendingCount(): Promise<{ orders: number; locations: number }> {
    const queue = await this.getPendingQueue();
    const locations = await this.getPendingLocations();
    
    return {
      orders: queue.length,
      locations: locations.length,
    };
  },

  /**
   * Limpa todos os dados de sincronização
   */
  async clearAllSyncData(): Promise<void> {
    try {
      // Limpar attachments persistidos
      const queue = await this.getPendingQueue();
      for (const item of queue) {
        if (item.attachments && item.attachments.length > 0) {
          await this.cleanupPersistedAttachments(item.attachments);
        }
      }

      await AsyncStorage.multiRemove([
        SYNC_STORAGE_KEYS.PENDING_SYNC_QUEUE,
        SYNC_STORAGE_KEYS.SYNCED_IDS,
        SYNC_STORAGE_KEYS.PENDING_LOCATIONS,
      ]);
    } catch (error) {
      console.warn("Erro ao limpar dados de sincronização:", error);
    }
  },
};




