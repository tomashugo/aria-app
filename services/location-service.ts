import * as Location from "expo-location";
import { API_BASE_URL, API_TIMEOUT, DEFAULT_HEADERS } from "../config/api";
import { syncService } from "./sync-service";

export interface LocationPayload {
  latitude: number;
  longitude: number;
  timestamp: string;
}

export const locationService = {
  /**
   * Envia a localização do usuário para o backend
   */
  async sendLocationToBackend(
    accessToken: string,
    location: Location.LocationObject
  ): Promise<void> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);

      // Formatar timestamp em UTC (ISO 8601)
      const timestamp = new Date().toISOString();

      const payload: LocationPayload = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        timestamp: timestamp,
      };

      const response = await fetch(`${API_BASE_URL}/app/team-location`, {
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
          errorData.message || "Erro ao enviar localização"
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
   * Envia a localização com fallback para buffer offline
   * Se a rede falhar, salva a localização para sincronização posterior
   */
  async sendLocationWithOfflineSupport(
    accessToken: string,
    location: Location.LocationObject
  ): Promise<{ sent: boolean; buffered: boolean }> {
    const timestamp = new Date().toISOString();

    const payload: LocationPayload = {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      timestamp: timestamp,
    };

    try {
      await this.sendLocationToBackend(accessToken, location);
      return { sent: true, buffered: false };
    } catch (error) {
      // Se falhar, salvar no buffer para sincronização posterior
      try {
        await syncService.addLocationToBuffer(accessToken, payload);
        return { sent: false, buffered: true };
      } catch (bufferError) {
        console.warn("Erro ao salvar localização no buffer:", bufferError);
        return { sent: false, buffered: false };
      }
    }
  },
};




