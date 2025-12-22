import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { locationService } from "../services/location-service";

const LOCATION_TASK_NAME = "background-location-tracking";
const TOKEN_STORAGE_KEY = "@aria:accessToken";

// Definir a task handler para processar atualizações de localização em background
TaskManager.defineTask(LOCATION_TASK_NAME, async ({ data, error }) => {
  if (error) {
    // Erro ao obter localização - tratamento silencioso
    return;
  }

  if (data) {
    const { locations } = data as { locations: Location.LocationObject[] };
    const location = locations[0];

    if (location) {
      try {
        // Obter token de acesso do storage
        const accessToken = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);

        if (accessToken) {
          // Enviar localização para o backend com suporte offline
          // Se falhar, será automaticamente salvo no buffer para sincronização posterior
          await locationService.sendLocationWithOfflineSupport(accessToken, location);
        }
      } catch (error) {
        // Erro silencioso - não interrompe o fluxo
        // A próxima atualização tentará novamente
      }
    }
  }
});

export { LOCATION_TASK_NAME };




