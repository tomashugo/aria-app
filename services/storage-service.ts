import AsyncStorage from "@react-native-async-storage/async-storage";

import { MaterialModel, WarehouseModel } from "./bdi-service";

// Chaves de armazenamento
const STORAGE_KEYS = {
  USER: "@aria:user",
  ACCESS_TOKEN: "@aria:accessToken",
  BDI_ORDERS: "@aria:bdi_orders",
  NOTE_FORM_DATA: "@aria:note_form_data",
  TIMER_DATA: "@aria:timer_data",
  SHIFT_START_DATE: "@aria:shift_start_date",
  VEHICLE_PLATE: "@aria:vehicle_plate",
  // Chaves para sincronização offline
  PENDING_SYNC_QUEUE: "@aria:pending_sync_queue",
  SYNCED_IDS: "@aria:synced_ids",
  PENDING_LOCATIONS: "@aria:pending_locations",
  // Chaves para cache de materiais e almoxarifados
  MATERIALS_CACHE: "@aria:materials_cache",
  WAREHOUSES_CACHE: "@aria:warehouses_cache",
};

export const storageService = {
  /**
   * Limpa todos os dados armazenados no app
   * CRITICAL: This function must remove ALL user-specific data to prevent data leakage
   */
  async clearAllData(): Promise<void> {
    try {
      // Obter todas as chaves do AsyncStorage
      const allKeys = await AsyncStorage.getAllKeys();

      // Filtrar apenas as chaves relacionadas ao app Aria
      // This includes ALL user-specific data to prevent data leakage between users
      const ariaKeys = allKeys.filter(
        (key) =>
          key.startsWith("@aria:") ||
          key.startsWith("timer_") ||
          key.startsWith("note_") ||
          key.startsWith("aria_") ||
          key.includes("aria") ||
          key.includes("bdi") ||
          key.includes("shift") ||
          key.includes("form")
      );

      // Remover todas as chaves relacionadas ao Aria
      if (ariaKeys.length > 0) {
        await AsyncStorage.multiRemove(ariaKeys);
      }

      // Additional safety: Also remove specific known keys
      const knownKeys = [
        STORAGE_KEYS.BDI_ORDERS,
        STORAGE_KEYS.NOTE_FORM_DATA,
        STORAGE_KEYS.TIMER_DATA,
        STORAGE_KEYS.SHIFT_START_DATE,
        STORAGE_KEYS.VEHICLE_PLATE,
        STORAGE_KEYS.PENDING_SYNC_QUEUE,
        STORAGE_KEYS.SYNCED_IDS,
        STORAGE_KEYS.PENDING_LOCATIONS,
        STORAGE_KEYS.MATERIALS_CACHE,
        STORAGE_KEYS.WAREHOUSES_CACHE,
      ];

      await AsyncStorage.multiRemove(knownKeys);
    } catch (error) {
      throw new Error("Erro ao limpar dados do app");
    }
  },

  /**
   * Limpa apenas os dados do BDI
   */
  async clearBdiData(): Promise<void> {
    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.BDI_ORDERS);
    } catch (error) {
      throw new Error("Erro ao limpar dados do BDI");
    }
  },

  /**
   * Limpa apenas os dados de autenticação
   */
  async clearAuthData(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([
        STORAGE_KEYS.USER,
        STORAGE_KEYS.ACCESS_TOKEN,
      ]);
    } catch (error) {
      throw new Error("Erro ao limpar dados de autenticação");
    }
  },

  /**
   * Limpa dados de formulários e timers
   */
  async clearFormData(): Promise<void> {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const formKeys = allKeys.filter(
        (key) => key.startsWith("note_") || key.startsWith("timer_")
      );

      if (formKeys.length > 0) {
        await AsyncStorage.multiRemove(formKeys);
      }
    } catch (error) {
      throw new Error("Erro ao limpar dados de formulários");
    }
  },

  /**
   * Lista todos os dados armazenados (para debug)
   */
  async listAllData(): Promise<void> {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const ariaKeys = allKeys.filter(
        (key) =>
          key.startsWith("@aria:") ||
          key.startsWith("timer_") ||
          key.startsWith("note_")
      );

      // Lista chaves encontradas no AsyncStorage
      for (const key of ariaKeys) {
        const value = await AsyncStorage.getItem(key);
        // Verificação silenciosa das chaves
      }
    } catch (error) {
      // Erro silencioso ao listar dados
    }
  },

  /**
   * Salva dados de início de turno
   */
  async saveShiftData(plate: string, date: string): Promise<void> {
    try {
      await AsyncStorage.multiSet([
        [STORAGE_KEYS.VEHICLE_PLATE, plate],
        [STORAGE_KEYS.SHIFT_START_DATE, date],
      ]);
    } catch (error) {
      throw new Error("Erro ao salvar dados de turno");
    }
  },

  /**
   * Recupera dados de turno
   */
  async getShiftData(): Promise<{ plate: string | null; date: string | null }> {
    try {
      const [plate, date] = await AsyncStorage.multiGet([
        STORAGE_KEYS.VEHICLE_PLATE,
        STORAGE_KEYS.SHIFT_START_DATE,
      ]);

      return {
        plate: plate[1],
        date: date[1],
      };
    } catch (error) {
      return { plate: null, date: null };
    }
  },

  /**
   * Limpa dados de turno
   */
  async clearShiftData(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([
        STORAGE_KEYS.VEHICLE_PLATE,
        STORAGE_KEYS.SHIFT_START_DATE,
      ]);
    } catch (error) {
      throw new Error("Erro ao limpar dados de turno");
    }
  },

  /**
   * Verifica se o turno foi iniciado hoje
   */
  async isShiftStartedToday(): Promise<boolean> {
    try {
      const shiftData = await this.getShiftData();
      if (!shiftData.date) return false;

      const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
      return shiftData.date === today;
    } catch (error) {
      return false;
    }
  },

  /**
   * Salva cache de materiais para uso offline
   */
  async saveMaterialsCache(materials: MaterialModel[]): Promise<void> {
    try {
      await AsyncStorage.setItem(
        STORAGE_KEYS.MATERIALS_CACHE,
        JSON.stringify(materials)
      );
    } catch (error) {
      // Erro silencioso ao salvar cache de materiais
      console.warn("Erro ao salvar cache de materiais:", error);
    }
  },

  /**
   * Recupera cache de materiais
   */
  async getMaterialsCache(): Promise<MaterialModel[]> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.MATERIALS_CACHE);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.warn("Erro ao recuperar cache de materiais:", error);
      return [];
    }
  },

  /**
   * Salva cache de almoxarifados para uso offline
   */
  async saveWarehousesCache(warehouses: WarehouseModel[]): Promise<void> {
    try {
      await AsyncStorage.setItem(
        STORAGE_KEYS.WAREHOUSES_CACHE,
        JSON.stringify(warehouses)
      );
    } catch (error) {
      // Erro silencioso ao salvar cache de almoxarifados
      console.warn("Erro ao salvar cache de almoxarifados:", error);
    }
  },

  /**
   * Recupera cache de almoxarifados
   */
  async getWarehousesCache(): Promise<WarehouseModel[]> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.WAREHOUSES_CACHE);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.warn("Erro ao recuperar cache de almoxarifados:", error);
      return [];
    }
  },

  /**
   * Limpa cache de materiais e almoxarifados
   */
  async clearMaterialsAndWarehousesCache(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([
        STORAGE_KEYS.MATERIALS_CACHE,
        STORAGE_KEYS.WAREHOUSES_CACHE,
      ]);
    } catch (error) {
      console.warn("Erro ao limpar cache de materiais e almoxarifados:", error);
    }
  },
};
