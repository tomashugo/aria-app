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
  refreshBdiOrders: (date?: Date) => Promise<void>;
  updateOrder: (orderId: string, updatedOrder: Order) => Promise<void>;
  clearError: () => void;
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
      loadStoredBdiOrders();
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

  return (
    <BdiContext.Provider
      value={{
        orders,
        isLoading,
        error,
        loadBdiOrders,
        refreshBdiOrders,
        updateOrder,
        clearError,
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
