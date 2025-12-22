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
  serviceBasketId: string | null;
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

const BdiContext = createContext<BdiContextData | null>(null);

const BDI_STORAGE_KEY = "@aria:bdi_orders";

// Interface for stored BDI data with plannedDate
interface StoredBdiData {
  orders: Order[];
  plannedDate: string; // Format: YYYY-MM-DD
  serviceBasketId?: string | null;
}

interface BdiProviderProps {
  children: ReactNode;
}

export function BdiProvider({ children }: BdiProviderProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [serviceBasketId, setServiceBasketId] = useState<string | null>(null);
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
      setServiceBasketId(null);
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

  /**
   * Pré-carrega materiais e almoxarifados para uso offline
   * Esta função roda em background e não bloqueia a operação principal
   */
  async function preloadMaterialsAndWarehouses(accessToken: string) {
    try {
      const [materials, warehouses] = await Promise.all([
        bdiService.listMaterials(accessToken),
        bdiService.listWarehouses(accessToken),
      ]);

      // Salvar no cache para uso offline
      await Promise.all([
        storageService.saveMaterialsCache(materials),
        storageService.saveWarehousesCache(warehouses),
      ]);

      console.log(
        `[BdiContext] Pré-carregamento concluído: ${materials.length} materiais, ${warehouses.length} almoxarifados`
      );
    } catch (error) {
      // Erro silencioso - não bloqueia a operação principal
      console.warn("[BdiContext] Erro ao pré-carregar materiais/almoxarifados:", error);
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

      // Obter dados do cache antes de buscar da API
      // para preservar status que foram atualizados localmente após sincronização
      let cachedOrders: Order[] = [];
      try {
        const cachedData = await AsyncStorage.getItem(BDI_STORAGE_KEY);
        if (cachedData) {
          const parsed = JSON.parse(cachedData);
          cachedOrders = parsed.orders || [];
        }
      } catch (e) {
        // Ignore cache errors
      }

      // Carregar service basket do dia atual usando o endpoint que retorna o ID
      const result = await bdiService.loadServiceBasketWithId(
        user.accessToken,
        user.id,
        plateToUse
      );

      // Mesclar status locais com dados da API
      // Se uma ordem local tem status "Finalizado" ou "Não Inspecionado" (sem Pendente Sync),
      // mas a API ainda retorna status anterior, manter o status local
      const mergedOrders = result.orders.map((apiOrder) => {
        const cachedOrder = cachedOrders.find((co) => co.id === apiOrder.id);
        
        if (cachedOrder) {
          // Se o cache tem "Finalizado" mas API não, manter o cache
          // (isso acontece quando a API ainda não refletiu a sincronização)
          const cachedStatus = cachedOrder.status?.name || "";
          const apiStatus = apiOrder.status?.name || "";
          
          // Status que indicam que a ordem foi finalizada localmente
          const finalizedStatuses = ["Finalizado", "Não Inspecionado"];
          
          // Se o cache tem status finalizado e a API tem status não-finalizado, preservar cache
          if (
            finalizedStatuses.includes(cachedStatus) &&
            !finalizedStatuses.includes(apiStatus) &&
            apiStatus !== "Finalizado (Pendente Sync)" &&
            apiStatus !== "Não Inspecionado (Pendente Sync)"
          ) {
            console.log(`[BdiContext] Preservando status local: ${apiOrder.id} (${cachedStatus} vs API: ${apiStatus})`);
            return {
              ...apiOrder,
              status: cachedOrder.status,
            };
          }
        }
        
        return apiOrder;
      });

      setOrders(mergedOrders);
      setServiceBasketId(result.serviceBasketId);

      // Format today's date for storage (YYYY-MM-DD)
      const formatDate = (d: Date) => {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
      };

      const todayDate = formatDate(new Date());

      // Salvar no storage com plannedDate e serviceBasketId
      // Usar mergedOrders para preservar status locais atualizados
      const storageData: StoredBdiData = {
        orders: mergedOrders,
        plannedDate: todayDate,
        serviceBasketId: result.serviceBasketId,
      };
      await AsyncStorage.setItem(BDI_STORAGE_KEY, JSON.stringify(storageData));

      // Pré-carregar materiais e almoxarifados em background para uso offline
      // Não bloqueia a operação principal
      preloadMaterialsAndWarehouses(user.accessToken);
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
            setServiceBasketId(parsedData.serviceBasketId || null);
            // Se conseguimos carregar do cache, limpar o erro
            setError(null);
          } else {
            // Cached data is for a different date, show empty list
            // This is normal behavior, not an error
            setOrders([]);
            setServiceBasketId(null);
            setError(null);
          }
        } else {
          setOrders([]);
          setServiceBasketId(null);
        }
      } catch (cacheError) {
        // Erro silencioso ao carregar do cache
        setOrders([]);
        setServiceBasketId(null);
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
      // NOTE: don't rely on the in-memory `orders` array here; it can be stale depending on navigation timing.
      // Source of truth for offline flows should be the cached `@aria:bdi_orders`.
      const storedData = await AsyncStorage.getItem(BDI_STORAGE_KEY);

      let baseOrders: Order[] = orders;
      let plannedDate = new Date().toISOString().split("T")[0];
      let serviceBasketId: string | null | undefined = undefined;

      if (storedData) {
        try {
          const parsedData: StoredBdiData = JSON.parse(storedData);
          baseOrders = parsedData.orders ?? baseOrders;
          plannedDate = parsedData.plannedDate ?? plannedDate;
          serviceBasketId = parsedData.serviceBasketId;
        } catch {
          // ignore parse errors; fall back to in-memory
        }
      }

      const updatedOrders = baseOrders.map((order) =>
        order.id === orderId ? updatedOrder : order
      );

      setOrders(updatedOrders);

      const storageData: StoredBdiData = {
        orders: updatedOrders,
        plannedDate,
        serviceBasketId: serviceBasketId ?? null,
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
      setServiceBasketId(null);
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

  return (
    <BdiContext.Provider
      value={{
        orders,
        serviceBasketId,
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
