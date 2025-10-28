import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { bdiService, Order } from "../services/bdi-service";
import { storageService } from "../services/storage-service";
import { useAuth } from "./AuthContext";

interface BdiContextData {
  orders: Order[];
  isLoading: boolean;
  error: string | null;
  loadBdiOrders: (date?: Date, carPlate?: string) => Promise<void>;
  loadServiceBasketToday: (carPlate?: string) => Promise<void>;
  refreshBdiOrders: (date?: Date, carPlate?: string) => Promise<void>;
  updateOrder: (orderId: string, updatedOrder: Order) => Promise<void>;
  clearError: () => void;
  clearCache: () => Promise<void>;
  hasServiceBasket: () => Promise<boolean>;
}

const BdiContext = createContext<BdiContextData>({} as BdiContextData);

const BDI_STORAGE_KEY = "@aria:bdi_orders";

interface BdiProviderProps {
  children: ReactNode;
}

export function BdiProvider({ children }: BdiProviderProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user, isAuthenticated } = useAuth();

  // Carregar dados do BDI do storage ao inicializar
  useEffect(() => {
    if (isAuthenticated && user) {
      // Não carregar dados antigos automaticamente
      // Deixar que o componente explore.tsx chame loadServiceBasketToday()
    }
  }, [isAuthenticated, user]);

  async function loadStoredBdiOrders() {
    try {
      setIsLoading(true);
      const storedOrders = await AsyncStorage.getItem(BDI_STORAGE_KEY);

      if (storedOrders) {
        const parsedOrders: Order[] = JSON.parse(storedOrders);
        setOrders(parsedOrders);
      }
    } catch (error) {
      // Erro silencioso ao carregar do storage
    } finally {
      setIsLoading(false);
    }
  }

  async function loadBdiOrders(date?: Date, carPlate?: string) {
    if (!user?.accessToken) {
      setError("Usuário não autenticado");
      return;
    }

    if (!user?.id) {
      setError("ID do usuário não encontrado");
      return;
    }

    try {
      setIsLoading(true);
      setError(null); // Limpar erro antes de tentar novamente

      const bdiOrders = await bdiService.loadBdi(
        user.accessToken,
        user.id,
        date,
        carPlate
      );
      setOrders(bdiOrders);

      // Salvar no storage
      await AsyncStorage.setItem(BDI_STORAGE_KEY, JSON.stringify(bdiOrders));
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Erro ao carregar BDI";
      setError(errorMessage);

      // Tentar carregar dados do cache se houver erro de rede
      try {
        const storedOrders = await AsyncStorage.getItem(BDI_STORAGE_KEY);
        if (storedOrders) {
          const parsedOrders: Order[] = JSON.parse(storedOrders);
          setOrders(parsedOrders);
          // Se conseguimos carregar do cache, limpar o erro
          setError(null);
        }
      } catch (cacheError) {
        // Erro silencioso ao carregar do cache
      }
    } finally {
      setIsLoading(false);
    }
  }

  async function loadServiceBasketToday(carPlate?: string) {
    if (!user?.accessToken) {
      setError("Usuário não autenticado");
      return;
    }

    if (!user?.id) {
      setError("ID do usuário não encontrado");
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      // Se carPlate não foi fornecido, tentar recuperar do storage
      let plateToUse = carPlate;
      if (!plateToUse) {
        const shiftData = await storageService.getShiftData();
        plateToUse = shiftData.plate || undefined;
      }

      // Carregar service basket do dia atual usando o endpoint específico
      const bdiOrders = await bdiService.loadBdi(
        user.accessToken,
        user.id,
        undefined, // Não passar data para usar o endpoint do dia atual
        plateToUse
      );

      setOrders(bdiOrders);

      // Salvar no storage
      await AsyncStorage.setItem(BDI_STORAGE_KEY, JSON.stringify(bdiOrders));
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Erro ao carregar service basket";
      setError(errorMessage);

      // Tentar carregar dados do cache se houver erro de rede
      try {
        const storedOrders = await AsyncStorage.getItem(BDI_STORAGE_KEY);
        if (storedOrders) {
          const parsedOrders: Order[] = JSON.parse(storedOrders);
          setOrders(parsedOrders);
          // Se conseguimos carregar do cache, limpar o erro
          setError(null);
        } else {
          setOrders([]);
        }
      } catch (cacheError) {
        // Erro silencioso ao carregar do cache
        setOrders([]);
      }
    } finally {
      setIsLoading(false);
    }
  }

  async function refreshBdiOrders(date?: Date, carPlate?: string) {
    await loadBdiOrders(date, carPlate);
  }

  async function updateOrder(orderId: string, updatedOrder: Order) {
    try {
      console.log(
        "🔄 Atualizando ordem:",
        orderId,
        "Status:",
        updatedOrder.status.name
      );

      const updatedOrders = orders.map((order) =>
        order.id === orderId ? updatedOrder : order
      );

      console.log("📝 Orders atualizados:", updatedOrders.length);
      setOrders(updatedOrders);

      // Update AsyncStorage
      await AsyncStorage.setItem(
        BDI_STORAGE_KEY,
        JSON.stringify(updatedOrders)
      );

      console.log("💾 AsyncStorage atualizado com sucesso");
    } catch (error) {
      console.error("❌ Erro ao atualizar ordem:", error);
      throw error;
    }
  }

  function clearError() {
    setError(null);
  }

  async function clearCache() {
    try {
      await AsyncStorage.removeItem(BDI_STORAGE_KEY);
      setOrders([]);
    } catch (error) {
      // Erro silencioso ao limpar cache
    }
  }

  async function hasServiceBasket(): Promise<boolean> {
    try {
      const storedOrders = await AsyncStorage.getItem(BDI_STORAGE_KEY);
      if (!storedOrders) return false;

      const parsedOrders: Order[] = JSON.parse(storedOrders);
      return parsedOrders.length > 0;
    } catch (error) {
      return false;
    }
  }

  return (
    <BdiContext.Provider
      value={{
        orders,
        isLoading,
        error,
        loadBdiOrders,
        loadServiceBasketToday,
        refreshBdiOrders,
        updateOrder,
        clearError,
        clearCache,
        hasServiceBasket,
      }}
    >
      {children}
    </BdiContext.Provider>
  );
}

export function useBdi() {
  const context = useContext(BdiContext);

  if (!context) {
    throw new Error("useBdi must be used within a BdiProvider");
  }

  return context;
}
