// BDI Service for loading service orders
export interface Partner {
  id: string;
  name: string;
  cpf: string | null;
  cnpj: string | null;
  birthDate: string | null;
  address: string | null;
  cep: string | null;
  createdAt: string;
  email: string | null;
  phone: string | null;
  contractId: string;
  updatedAt: string;
}

export interface Contract {
  id: string;
  number: string;
  contractor: string;
  cnpj: string;
  cpf: string;
  alias: string;
  startValidity: string;
  endValidity: string;
  statusText: string;
  planId: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConsumerUnit {
  id: string;
  installation: string;
  address: string | null;
  cep: string | null;
  latitude: number;
  longitude: number;
  meter: string | null;
  contractId: string;
  partnerId: string;
  createdAt: string;
  updatedAt: string;
  partner: Partner;
}

export interface ServiceType {
  id: string;
  name: string;
  estimatedTimeMin: number;
  estimatedCost: string | null;
  estimatedMaterial: string | null;
  priority: number;
  contractId: string;
  skillId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Status {
  id: string;
  name: string;
  contractId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  number: string;
  seq: number;
  origin: string;
  note: string | null;
  attachments: any[];
  closedAt: string | null;
  contractId: string;
  consumerUnitId: string;
  serviceTypeId: string;
  statusId: string;
  createdAt: string;
  updatedAt: string;
  contract: Contract;
  consumerUnit: ConsumerUnit;
  serviceType: ServiceType;
  status: Status;
}

export interface ServiceBasket {
  id: string;
  plannedDate: string;
  accountId: string;
  contractId: string;
  createdAt: string;
  updatedAt: string;
  orders: Order[];
}

export interface LoadServiceBasketResponse {
  serviceBasket: ServiceBasket | null;
}

export interface LoadBdiResponse {
  orders: Order[];
}

import { API_BASE_URL, API_TIMEOUT, DEFAULT_HEADERS } from "../config/api";

export interface FinalizeOrderPayload {
  id: string;
  note: string;
  workDone: string;
  materials: string;
  timeSpent: number;
  closedAt: string;
  attachments: string[];
}

export interface NotInspectedOrderPayload {
  id: string;
  note: string;
}

export const bdiService = {
  /**
   * Carrega lista de service basket (ordens de serviço) autenticada
   */
  async loadBdi(
    accessToken: string,
    accountId: string,
    date?: Date,
    carPlate?: string
  ): Promise<Order[]> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);

      // Format date as YYYY-MM-DD if provided
      // Use local date to avoid timezone issues
      const formatDate = (d: Date) => {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
      };

      // Determine which endpoint to use based on date and car plate
      let endpoint: string;
      if (!date) {
        // No date provided, use current endpoint for today
        if (carPlate) {
          // Include car plate in endpoint
          endpoint = `${API_BASE_URL}/app/load-service-basket/${accountId}/${carPlate}`;
        } else {
          endpoint = `${API_BASE_URL}/app/load-service-basket/${accountId}`;
        }
      } else {
        // Check if the date is today
        const today = new Date();
        const isToday =
          today.getFullYear() === date.getFullYear() &&
          today.getMonth() === date.getMonth() &&
          today.getDate() === date.getDate();

        if (isToday) {
          // Use current endpoint for today
          if (carPlate) {
            // Include car plate in endpoint
            endpoint = `${API_BASE_URL}/app/load-service-basket/${accountId}/${carPlate}`;
          } else {
            endpoint = `${API_BASE_URL}/app/load-service-basket/${accountId}`;
          }
        } else {
          // Use new endpoint for past dates
          const plannedDate = formatDate(date);
          endpoint = `${API_BASE_URL}/app/load-service-basket-by-date/${plannedDate}`;
        }
      }

      const response = await fetch(endpoint, {
        method: "GET",
        headers: {
          ...DEFAULT_HEADERS,
          Authorization: `Bearer ${accessToken}`,
        },
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Erro ao carregar service basket");
      }

      const data: LoadServiceBasketResponse = await response.json();

      // Handle case where serviceBasket is null (no data for the date)
      if (!data.serviceBasket) {
        return [];
      }

      return data.serviceBasket.orders || [];
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === "AbortError") {
          throw new Error(
            "Timeout da conexão. Verifique sua internet e tente novamente."
          );
        }
        if (error.message.includes("Network request failed")) {
          throw new Error(
            "Erro de rede. Verifique se o servidor está rodando e sua conexão com a internet."
          );
        }
        throw error;
      }
      throw new Error(
        "Erro de conexão. Verifique sua internet e tente novamente."
      );
    }
  },

  /**
   * Finaliza uma ordem de serviço
   */
  async finalizeOrder(
    accessToken: string,
    payload: FinalizeOrderPayload
  ): Promise<void> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);

      const response = await fetch(`${API_BASE_URL}/app/finalize-order`, {
        method: "POST",
        headers: {
          ...DEFAULT_HEADERS,
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Erro ao finalizar ordem");
      }
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === "AbortError") {
          throw new Error(
            "Timeout da conexão. Verifique sua internet e tente novamente."
          );
        }
        if (error.message.includes("Network request failed")) {
          throw new Error(
            "Erro de rede. Verifique se o servidor está rodando e sua conexão com a internet."
          );
        }
        throw error;
      }
      throw new Error(
        "Erro de conexão. Verifique sua internet e tente novamente."
      );
    }
  },

  /**
   * Carrega uma ordem específica por ID
   */
  async loadOrder(accessToken: string, orderId: string): Promise<Order> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);

      const response = await fetch(
        `${API_BASE_URL}/app/load-order-by-id/${orderId}`,
        {
          method: "GET",
          headers: {
            ...DEFAULT_HEADERS,
            Authorization: `Bearer ${accessToken}`,
          },
          signal: controller.signal,
        }
      );

      clearTimeout(timeout);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Erro ao carregar ordem");
      }

      const data: { order: Order } = await response.json();
      return data.order;
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === "AbortError") {
          throw new Error(
            "Timeout da conexão. Verifique sua internet e tente novamente."
          );
        }
        if (error.message.includes("Network request failed")) {
          throw new Error(
            "Erro de rede. Verifique se o servidor está rodando e sua conexão com a internet."
          );
        }
        throw error;
      }
      throw new Error(
        "Erro de conexão. Verifique sua internet e tente novamente."
      );
    }
  },

  /**
   * Marca uma ordem como não inspecionada
   */
  async notInspectedOrder(
    accessToken: string,
    payload: NotInspectedOrderPayload
  ): Promise<void> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);

      const response = await fetch(`${API_BASE_URL}/app/ni-order`, {
        method: "PUT",
        headers: {
          ...DEFAULT_HEADERS,
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.message || "Erro ao marcar como não inspecionada"
        );
      }
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === "AbortError") {
          throw new Error(
            "Timeout da conexão. Verifique sua internet e tente novamente."
          );
        }
        if (error.message.includes("Network request failed")) {
          throw new Error(
            "Erro de rede. Verifique se o servidor está rodando e sua conexão com a internet."
          );
        }
        throw error;
      }
      throw new Error(
        "Erro de conexão. Verifique sua internet e tente novamente."
      );
    }
  },
};
