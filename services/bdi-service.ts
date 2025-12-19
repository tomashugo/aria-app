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

export interface LoadServiceBasketResult {
  orders: Order[];
  serviceBasketId: string | null;
}

export interface LoadBdiResponse {
  orders: Order[];
}

export interface WarehouseModel {
  id: string;
  name: string;
  address: string | null;
  contractId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MaterialModel {
  id: string;
  name: string;
  description: string | null;
  unit: string | null;
  contractId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MaterialOrderModel {
  id: string;
  quantity: number;
  orderId: string;
  materialId: string;
  warehouseId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

import * as FileSystem from "expo-file-system/legacy";
import { API_BASE_URL, API_TIMEOUT, DEFAULT_HEADERS } from "../config/api";

export interface FinalizeOrderPayload {
  id: string; // Used internally, will be sent as orderId to the API
  note: string;
  workDone: string;
  materials: string;
  timeSpent: number;
  closedAt: string;
  attachments: string[];
}

export interface Attachment {
  uri: string;
  type: string;
  name: string;
}

export interface FinalizeOrderOptions {
  attachments?: Attachment[];
  clientSignature?: string; // Base64 string da assinatura
}

export interface NotInspectedOrderPayload {
  id: string;
  note: string;
}

export interface CreateMaterialOrderPayload {
  quantity: number;
  materialId: string;
  warehouseId: string | null;
  orderId: string;
}

export const bdiService = {
  /**
   * Carrega service basket completo com ID (para checklists)
   */
  async loadServiceBasketWithId(
    accessToken: string,
    accountId: string,
    carPlate?: string
  ): Promise<LoadServiceBasketResult> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);

      let endpoint: string;
      if (carPlate) {
        endpoint = `${API_BASE_URL}/app/load-service-basket/${accountId}/${carPlate}`;
      } else {
        endpoint = `${API_BASE_URL}/app/load-service-basket/${accountId}`;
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

      if (!data.serviceBasket) {
        return { orders: [], serviceBasketId: null };
      }

      return {
        orders: data.serviceBasket.orders || [],
        serviceBasketId: data.serviceBasket.id,
      };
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
    payload: FinalizeOrderPayload,
    options: FinalizeOrderOptions = {}
  ): Promise<void> {
    // Variável para armazenar o URI do arquivo temporário da assinatura (para limpeza depois)
    let signatureFileUri: string | null = null;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);

      const { attachments = [], clientSignature } = options;

      let response: Response;

      console.log("[finalizeOrder] payload.id:", payload.id);
      
      // Backend SEMPRE espera multipart/form-data
      const formData = new FormData();

      // Adicionar campos de texto do payload
      formData.append("id", payload.id);
      if (payload.note) {
        formData.append("note", payload.note);
      }
      if (payload.workDone) {
        formData.append("workDone", payload.workDone);
      }
      if (payload.materials) {
        formData.append("materials", payload.materials);
      }
      if (payload.timeSpent !== undefined && payload.timeSpent !== null) {
        formData.append("timeSpent", payload.timeSpent.toString());
      }
      if (payload.closedAt) {
        formData.append("closedAt", payload.closedAt);
      }
      
      console.log("[finalizeOrder] FormData fields: id=" + payload.id);

      // Função auxiliar para determinar o MIME type baseado no nome do arquivo
      const getMimeType = (fileName: string, fileType: string): string => {
        if (fileType === "video") {
          const ext = fileName.toLowerCase().split(".").pop();
          if (ext === "mp4") return "video/mp4";
          if (ext === "mov") return "video/quicktime";
          if (ext === "avi") return "video/x-msvideo";
          return "video/mp4"; // default
        } else {
          // image
          const ext = fileName.toLowerCase().split(".").pop();
          if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
          if (ext === "png") return "image/png";
          if (ext === "gif") return "image/gif";
          if (ext === "webp") return "image/webp";
          return "image/jpeg"; // default
        }
      };

      // Adicionar arquivos dos attachments (se houver)
      if (attachments && attachments.length > 0) {
        attachments.forEach((attachment) => {
          // No React Native, o formato do arquivo precisa incluir uri, type e name
          const fileObj = {
            uri: attachment.uri,
            type: getMimeType(attachment.name, attachment.type),
            name: attachment.name,
          };
          // Usar o mesmo nome de campo para múltiplos arquivos (o backend deve aceitar array)
          formData.append("attachments", fileObj as any);
        });
      }

      // Adicionar assinatura do cliente como um attachment adicional
      // O servidor espera todos os arquivos no campo "attachments"
      if (clientSignature && clientSignature.trim()) {
        // A assinatura vem como base64 string (data:image/png;base64,... ou apenas base64)
        // Vamos converter para um arquivo temporário e enviar como attachment
        let base64Data = clientSignature;

        // Se começar com "data:image", extrair apenas a parte base64
        if (base64Data.startsWith("data:")) {
          const base64Match = base64Data.match(
            /^data:image\/([^;]+);base64,(.+)$/
          );
          if (base64Match) {
            base64Data = base64Match[2]; // Extrair apenas o base64
          }
        }

        try {
          // Criar um arquivo temporário a partir do base64
          const fileName = `client_signature_${Date.now()}.png`;
          signatureFileUri = `${FileSystem.cacheDirectory}${fileName}`;

          // Verificar se o cacheDirectory existe
          if (!FileSystem.cacheDirectory) {
            throw new Error("cacheDirectory não está disponível");
          }

          // Escrever o base64 no arquivo temporário
          await FileSystem.writeAsStringAsync(signatureFileUri, base64Data, {
            encoding: "base64",
          });

          // Verificar se o arquivo foi criado (usando try-catch para evitar erro se getInfoAsync falhar)
          try {
            const fileInfo = await FileSystem.getInfoAsync(signatureFileUri);
            if (!fileInfo.exists) {
              throw new Error("Arquivo temporário não foi criado");
            }
          } catch (fileCheckError) {
            // Se getInfoAsync falhar, assumir que o arquivo foi criado e continuar
            // (o writeAsStringAsync teria lançado erro se não tivesse funcionado)
            console.warn(
              "Não foi possível verificar se o arquivo foi criado, mas continuando:",
              fileCheckError
            );
          }

          // Adicionar a assinatura como um attachment adicional
          // O servidor deve processar todos os arquivos enviados em "attachments"
          const signatureFile = {
            uri: signatureFileUri,
            type: "image/png",
            name: "client_signature.png", // Nome específico para identificar como assinatura
          };
          formData.append("attachments", signatureFile as any);
        } catch (sigError) {
          // Se falhar ao criar arquivo, logar o erro mas não bloquear o envio
          console.warn(
            "Erro ao criar arquivo temporário da assinatura:",
            sigError
          );
          // Não adicionar a assinatura se falhar ao criar o arquivo
          signatureFileUri = null; // Garantir que não tentaremos limpar um arquivo que não existe
        }
      }

      response = await fetch(`${API_BASE_URL}/app/finalize-order`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          // Não incluir Content-Type - o fetch define automaticamente para multipart/form-data
        },
        body: formData,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        // Tentar obter a mensagem de erro do response
        let errorMessage = "Erro ao finalizar ordem";
        try {
          const errorText = await response.text();
          console.error("Erro do servidor:", response.status, errorText);
          if (errorText) {
            try {
              const errorData = JSON.parse(errorText);
              errorMessage =
                errorData.message || errorData.error || errorMessage;
            } catch {
              // Se não for JSON, tentar extrair a mensagem de erro do HTML/texto
              // Remover tags HTML se presente
              const cleanError = errorText
                .replace(/<[^>]*>/g, " ")
                .replace(/&nbsp;/g, " ")
                .replace(/\s+/g, " ")
                .trim();

              // Procurar por mensagens de erro comuns
              if (cleanError.includes("MulterError")) {
                const multerMatch = cleanError.match(
                  /MulterError:\s*([^\n<]+)/
                );
                if (multerMatch) {
                  errorMessage = `Erro no upload: ${multerMatch[1].trim()}`;
                } else {
                  errorMessage = "Erro no processamento dos arquivos enviados";
                }
              } else {
                errorMessage = cleanError.substring(0, 200) || errorMessage;
              }
            }
          }
        } catch (parseError) {
          // Se falhar ao ler a resposta, usar mensagem padrão
          errorMessage = `Erro ao finalizar ordem (Status: ${response.status})`;
        }
        throw new Error(errorMessage);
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
    } finally {
      // Limpar arquivo temporário da assinatura após o envio (sucesso ou erro)
      if (signatureFileUri) {
        try {
          const fileInfo = await FileSystem.getInfoAsync(signatureFileUri);
          if (fileInfo.exists) {
            await FileSystem.deleteAsync(signatureFileUri, {
              idempotent: true,
            });
          }
        } catch (cleanupError) {
          // Erro silencioso na limpeza do arquivo temporário
          console.warn(
            "Erro ao limpar arquivo temporário da assinatura:",
            cleanupError
          );
        }
      }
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

  /**
   * Lista todos os almoxarifados (warehouses)
   */
  async listWarehouses(accessToken: string): Promise<WarehouseModel[]> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);

      const response = await fetch(`${API_BASE_URL}/app/list-warehouse`, {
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
        throw new Error(
          errorData.message || "Erro ao carregar almoxarifados"
        );
      }

      const responseData = await response.json();
      // A resposta pode vir como array direto ou dentro de um objeto
      // Tenta ambos os formatos
      let data: WarehouseModel[];
      if (Array.isArray(responseData)) {
        data = responseData;
      } else if (responseData.warehouses && Array.isArray(responseData.warehouses)) {
        data = responseData.warehouses;
      } else if (responseData.data && Array.isArray(responseData.data)) {
        data = responseData.data;
      } else {
        // Se não for nenhum formato esperado, retorna array vazio
        console.warn("Formato de resposta inesperado de /app/list-warehouse:", responseData);
        return [];
      }
      return data;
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
   * Lista todos os materiais
   */
  async listMaterials(accessToken: string): Promise<MaterialModel[]> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);

      const response = await fetch(`${API_BASE_URL}/app/list-material`, {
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
        throw new Error(errorData.message || "Erro ao carregar materiais");
      }

      const responseData = await response.json();
      // A resposta pode vir como array direto ou dentro de um objeto
      // Tenta ambos os formatos
      let data: MaterialModel[];
      if (Array.isArray(responseData)) {
        data = responseData;
      } else if (responseData.materials && Array.isArray(responseData.materials)) {
        data = responseData.materials;
      } else if (responseData.data && Array.isArray(responseData.data)) {
        data = responseData.data;
      } else {
        // Se não for nenhum formato esperado, retorna array vazio
        console.warn("Formato de resposta inesperado de /app/list-material:", responseData);
        return [];
      }
      return data;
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
   * Cria um MaterialOrder (material utilizado em uma ordem)
   */
  async createMaterialOrder(
    accessToken: string,
    payload: CreateMaterialOrderPayload
  ): Promise<MaterialOrderModel> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);

      const response = await fetch(`${API_BASE_URL}/app/create-material-order`, {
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
        throw new Error(
          errorData.message || "Erro ao criar material order"
        );
      }

      const data: MaterialOrderModel = await response.json();
      return data;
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
