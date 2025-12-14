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
  setOrdersFromServiceBasket: (orders: Order[], plannedDate: string) => Promise<void>;
}

const BdiContext = createContext<BdiContextData>({} as BdiContextData);

const BDI_STORAGE_KEY = "@aria:bdi_orders";

// Interface for stored BDI data with plannedDate
interface StoredBdiData {
  orders: Order[];
  plannedDate: string; // Format: YYYY-MM-DD
}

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
    } else if (!isAuthenticated || !user) {
      // CRITICAL: Clear orders when user logs out or becomes null
      // This prevents showing previous user's data to new user
      setOrders([]);
      setError(null);
    }
  }, [isAuthenticated, user]);

  async function loadStoredBdiOrders() {
    try {
      setIsLoading(true);
      const storedData = await AsyncStorage.getItem(BDI_STORAGE_KEY);

      if (storedData) {
        const parsedData: StoredBdiData = JSON.parse(storedData);
        setOrders(parsedData.orders);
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

      // Clear any existing errors since API call was successful
      // (even if empty array - this is normal behavior, not an error)
      setError(null);

      // Format date for storage (YYYY-MM-DD)
      const formatDate = (d: Date) => {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
      };

      // Determine plannedDate for storage
      const plannedDate = date ? formatDate(date) : formatDate(new Date());

      // Salvar no storage com plannedDate
      const storageData: StoredBdiData = {
        orders: bdiOrders,
        plannedDate: plannedDate,
      };
      await AsyncStorage.setItem(BDI_STORAGE_KEY, JSON.stringify(storageData));
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Erro ao carregar BDI";
      setError(errorMessage);

      // Tentar carregar dados do cache se houver erro de rede
      try {
        const storedData = await AsyncStorage.getItem(BDI_STORAGE_KEY);
        if (storedData) {
          const parsedData: StoredBdiData = JSON.parse(storedData);

          // Format requested date for comparison
          const formatDate = (d: Date) => {
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, "0");
            const day = String(d.getDate()).padStart(2, "0");
            return `${year}-${month}-${day}`;
          };

          const requestedDate = date
            ? formatDate(date)
            : formatDate(new Date());

          // Only use cached data if the plannedDate matches the requested date
          if (parsedData.plannedDate === requestedDate) {
            setOrders(parsedData.orders);
            // Se conseguimos carregar do cache, limpar o erro
            setError(null);
          } else {
            // Cached data is for a different date, show empty list
            // This is normal behavior, not an error
            setOrders([]);
            setError(null);
          }
        }
      } catch (cacheError) {
        // Erro silencioso ao carregar do cache
        setOrders([]);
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

      // Format today's date for storage (YYYY-MM-DD)
      const formatDate = (d: Date) => {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
      };

      const todayDate = formatDate(new Date());

      // Salvar no storage com plannedDate
      const storageData: StoredBdiData = {
        orders: bdiOrders,
        plannedDate: todayDate,
      };
      await AsyncStorage.setItem(BDI_STORAGE_KEY, JSON.stringify(storageData));
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Erro ao carregar service basket";
      setError(errorMessage);

      // Tentar carregar dados do cache se houver erro de rede
      try {
        const storedData = await AsyncStorage.getItem(BDI_STORAGE_KEY);
        if (storedData) {
          const parsedData: StoredBdiData = JSON.parse(storedData);

          // Format today's date for comparison
          const formatDate = (d: Date) => {
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, "0");
            const day = String(d.getDate()).padStart(2, "0");
            return `${year}-${month}-${day}`;
          };

          const todayDate = formatDate(new Date());

          // Only use cached data if the plannedDate matches today's date
          if (parsedData.plannedDate === todayDate) {
            setOrders(parsedData.orders);
            // Se conseguimos carregar do cache, limpar o erro
            setError(null);
          } else {
            // Cached data is for a different date, show empty list
            // This is normal behavior, not an error
            setOrders([]);
            setError(null);
          }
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
      const updatedOrders = orders.map((order) =>
        order.id === orderId ? updatedOrder : order
      );

      setOrders(updatedOrders);

      // Get current stored data to preserve plannedDate
      const storedData = await AsyncStorage.getItem(BDI_STORAGE_KEY);
      let plannedDate = new Date().toISOString().split("T")[0]; // Default to today

      if (storedData) {
        try {
          const parsedData: StoredBdiData = JSON.parse(storedData);
          plannedDate = parsedData.plannedDate;
        } catch (error) {
          // If parsing fails, use today's date
        }
      }

      // Update AsyncStorage with preserved plannedDate
      const storageData: StoredBdiData = {
        orders: updatedOrders,
        plannedDate: plannedDate,
      };
      await AsyncStorage.setItem(BDI_STORAGE_KEY, JSON.stringify(storageData));
    } catch (error) {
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
      const storedData = await AsyncStorage.getItem(BDI_STORAGE_KEY);
      if (!storedData) return false;

      const parsedData: StoredBdiData = JSON.parse(storedData);
      return parsedData.orders.length > 0;
    } catch (error) {
      return false;
    }
  }

  async function setOrdersFromServiceBasket(ordersData: Order[], plannedDate: string): Promise<void> {
    try {
      setOrders(ordersData);
      setError(null);

      // Salvar no storage com plannedDate
      const storageData: StoredBdiData = {
        orders: ordersData,
        plannedDate: plannedDate,
      };
      await AsyncStorage.setItem(BDI_STORAGE_KEY, JSON.stringify(storageData));
    } catch (error) {
      // Erro silencioso ao salvar no storage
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
        setOrdersFromServiceBasket,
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
