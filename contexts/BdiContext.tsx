import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { bdiService, Order } from "../services/bdi-service";
import { useAuth } from "./AuthContext";

interface BdiContextData {
  orders: Order[];
  isLoading: boolean;
  error: string | null;
  loadBdiOrders: (date?: Date) => Promise<void>;
  loadServiceBasketToday: () => Promise<void>;
  refreshBdiOrders: (date?: Date) => Promise<void>;
  updateOrder: (orderId: string, updatedOrder: Order) => Promise<void>;
  clearError: () => void;
  clearCache: () => Promise<void>;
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
      console.error("Erro ao carregar BDI do storage:", error);
    } finally {
      setIsLoading(false);
    }
  }

  async function loadBdiOrders(date?: Date) {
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
        date
      );
      setOrders(bdiOrders);

      // Salvar no storage
      await AsyncStorage.setItem(BDI_STORAGE_KEY, JSON.stringify(bdiOrders));
    } catch (error) {
      console.error("Erro ao carregar BDI:", error);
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
        console.error("Erro ao carregar do cache:", cacheError);
      }
    } finally {
      setIsLoading(false);
    }
  }

  async function loadServiceBasketToday() {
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

      // Limpar dados antigos do storage para forçar carregamento fresco
      await AsyncStorage.removeItem(BDI_STORAGE_KEY);
      setOrders([]); // Limpar orders atuais

      console.log("🔄 Carregando service basket do dia atual...");

      // Carregar service basket do dia atual usando o endpoint específico
      const bdiOrders = await bdiService.loadBdi(
        user.accessToken,
        user.id
        // Não passar data para usar o endpoint do dia atual
      );

      console.log("✅ Service basket carregado:", bdiOrders.length, "notas");
      setOrders(bdiOrders);

      // Salvar no storage
      await AsyncStorage.setItem(BDI_STORAGE_KEY, JSON.stringify(bdiOrders));
    } catch (error) {
      console.error("❌ Erro ao carregar service basket do dia atual:", error);
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Erro ao carregar service basket";
      setError(errorMessage);

      // Não tentar carregar dados do cache para evitar dados antigos
      setOrders([]);
    } finally {
      setIsLoading(false);
    }
  }

  async function refreshBdiOrders(date?: Date) {
    await loadBdiOrders(date);
  }

  async function updateOrder(orderId: string, updatedOrder: Order) {
    try {
      const updatedOrders = orders.map((order) =>
        order.id === orderId ? updatedOrder : order
      );

      setOrders(updatedOrders);

      // Update AsyncStorage
      await AsyncStorage.setItem(
        BDI_STORAGE_KEY,
        JSON.stringify(updatedOrders)
      );
    } catch (error) {
      console.error("Erro ao atualizar ordem:", error);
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
      console.log("🗑️ Cache limpo com sucesso");
    } catch (error) {
      console.error("Erro ao limpar cache:", error);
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
