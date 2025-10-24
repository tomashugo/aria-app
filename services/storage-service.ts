import AsyncStorage from "@react-native-async-storage/async-storage";

// Chaves de armazenamento
const STORAGE_KEYS = {
  USER: "@aria:user",
  ACCESS_TOKEN: "@aria:accessToken",
  BDI_ORDERS: "@aria:bdi_orders",
  NOTE_FORM_DATA: "@aria:note_form_data",
  TIMER_DATA: "@aria:timer_data",
};

export const storageService = {
  /**
   * Limpa todos os dados armazenados no app
   */
  async clearAllData(): Promise<void> {
    try {
      // Obter todas as chaves do AsyncStorage
      const allKeys = await AsyncStorage.getAllKeys();

      // Filtrar apenas as chaves relacionadas ao app Aria
      const ariaKeys = allKeys.filter(
        (key) =>
          key.startsWith("@aria:") ||
          key.startsWith("timer_") ||
          key.startsWith("note_")
      );

      // Remover todas as chaves relacionadas ao Aria
      if (ariaKeys.length > 0) {
        await AsyncStorage.multiRemove(ariaKeys);
        console.log("Dados do app limpos:", ariaKeys);
      }

      console.log("✅ Todos os dados do app foram limpos com sucesso!");
    } catch (error) {
      console.error("❌ Erro ao limpar dados do app:", error);
      throw new Error("Erro ao limpar dados do app");
    }
  },

  /**
   * Limpa apenas os dados do BDI
   */
  async clearBdiData(): Promise<void> {
    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.BDI_ORDERS);
      console.log("✅ Dados do BDI limpos com sucesso!");
    } catch (error) {
      console.error("❌ Erro ao limpar dados do BDI:", error);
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
      console.log("✅ Dados de autenticação limpos com sucesso!");
    } catch (error) {
      console.error("❌ Erro ao limpar dados de autenticação:", error);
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
        console.log("✅ Dados de formulários e timers limpos:", formKeys);
      }
    } catch (error) {
      console.error("❌ Erro ao limpar dados de formulários:", error);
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

      console.log("📋 Chaves encontradas no AsyncStorage:");
      for (const key of ariaKeys) {
        const value = await AsyncStorage.getItem(key);
        console.log(
          `  ${key}: ${value ? "✅ (dados presentes)" : "❌ (vazio)"}`
        );
      }
    } catch (error) {
      console.error("❌ Erro ao listar dados:", error);
    }
  },
};
