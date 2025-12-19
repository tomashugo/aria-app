// Checklist Service for managing checklists in the app
import { API_BASE_URL, API_TIMEOUT, DEFAULT_HEADERS } from "../config/api";

// Types
export type TriggerMoment = "SHIFT_START" | "BEFORE_SERVICE" | "AFTER_SERVICE";
export type FieldType = "BOOLEAN" | "LIST" | "TEXT";

export interface ChecklistTemplateField {
  id: string;
  label: string;
  fieldType: FieldType;
  options: string[]; // Only used for LIST type
  order: number;
}

export interface ChecklistTemplate {
  id: string;
  name: string;
  triggerMoment: TriggerMoment;
  isRequired: boolean;
  fields: ChecklistTemplateField[];
}

export interface ListChecklistTemplateResponse {
  checklistTemplates: ChecklistTemplate[];
}

export interface FieldResponse {
  checklistTemplateFieldId: string;
  value: string;
}

export interface CreateChecklistResponsePayload {
  checklistTemplateId: string;
  serviceBasketId: string | null;
  orderId: string | null;
  fieldResponses: FieldResponse[];
}

export const checklistService = {
  /**
   * List checklist templates by trigger moment
   */
  async listTemplates(
    accessToken: string,
    triggerMoment: TriggerMoment
  ): Promise<ChecklistTemplate[]> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);

      const url = `${API_BASE_URL}/app/list-checklist-template?triggerMoment=${encodeURIComponent(triggerMoment)}`;

      const response = await fetch(url, {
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
          errorData.error || errorData.message || "Erro ao carregar templates de checklist"
        );
      }

      const data: ListChecklistTemplateResponse = await response.json();
      return data.checklistTemplates || [];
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
   * Submit checklist response
   */
  async submitResponse(
    accessToken: string,
    payload: CreateChecklistResponsePayload
  ): Promise<void> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);

      const url = `${API_BASE_URL}/app/create-checklist-response`;

      const response = await fetch(url, {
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
          errorData.error || errorData.message || "Erro ao enviar resposta do checklist"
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
   * Get required checklists for a trigger moment
   */
  async getRequiredChecklists(
    accessToken: string,
    triggerMoment: TriggerMoment
  ): Promise<ChecklistTemplate[]> {
    const templates = await this.listTemplates(accessToken, triggerMoment);
    return templates.filter((template) => template.isRequired);
  },

  /**
   * Check if there are any required checklists for a trigger moment
   */
  async hasRequiredChecklists(
    accessToken: string,
    triggerMoment: TriggerMoment
  ): Promise<boolean> {
    const required = await this.getRequiredChecklists(accessToken, triggerMoment);
    return required.length > 0;
  },
};
