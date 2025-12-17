import * as Location from "expo-location";
import { useEffect, useRef } from "react";
import { useAuth } from "../contexts/AuthContext";
import { locationService } from "../services/location-service";
import { LOCATION_TASK_NAME } from "../tasks/location-task";

const LOCATION_UPDATE_INTERVAL = 5 * 60 * 1000; // 5 minutos em milissegundos

export function useLocationTracking() {
  const { isAuthenticated, user } = useAuth();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    // Só inicia rastreamento se o usuário estiver autenticado
    if (!isAuthenticated || !user?.accessToken) {
      // Para rastreamento se existir
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      // Para a tarefa de background se estiver rodando
      Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME).catch(() => {
        // Ignora erro se a tarefa não estiver rodando
      });
      return;
    }

    let isMounted = true;

    const startTracking = async () => {
      try {
        // Primeiro solicitar permissão de foreground
        const foregroundStatus = await Location.requestForegroundPermissionsAsync();
        
        if (foregroundStatus.status !== "granted") {
          // Permissão de foreground negada, não inicia rastreamento
          return;
        }

        // Enviar localização imediatamente (com suporte offline)
        try {
          const currentLocation = await Location.getCurrentPositionAsync({});
          await locationService.sendLocationWithOfflineSupport(
            user.accessToken,
            currentLocation
          );
        } catch (error) {
          // Erro silencioso
        }

        // Solicitar permissão de background
        const backgroundStatus = await Location.requestBackgroundPermissionsAsync();

        if (backgroundStatus.status === "granted") {
          // Permissão de background concedida - usar startLocationUpdatesAsync
          // A task handler definida em tasks/location-task.ts processará as atualizações
          await Location.startLocationUpdatesAsync(LOCATION_TASK_NAME, {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: LOCATION_UPDATE_INTERVAL,
            distanceInterval: 0, // Não usar filtro de distância, apenas tempo
            foregroundService: {
              notificationTitle: "Rastreamento de Localização",
              notificationBody: "O app está rastreando sua localização em background",
            },
            showsBackgroundLocationIndicator: true, // Mostra indicador no iOS
          });
        } else {
          // Permissão de background negada - usar fallback com setInterval (só funciona em foreground)
          intervalRef.current = setInterval(async () => {
            if (!isMounted || !user?.accessToken) {
              return;
            }

            try {
              const currentLocation = await Location.getCurrentPositionAsync({});
              await locationService.sendLocationWithOfflineSupport(
                user.accessToken,
                currentLocation
              );
            } catch (error) {
              // Erro silencioso
            }
          }, LOCATION_UPDATE_INTERVAL);
        }
      } catch (error) {
        // Erro ao solicitar permissão ou iniciar rastreamento
        // Tratamento silencioso
      }
    };

    startTracking();

    // Cleanup: parar rastreamento quando componente desmonta ou usuário desloga
    return () => {
      isMounted = false;
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME).catch(() => {
        // Ignora erro se a tarefa não estiver rodando
      });
    };
  }, [isAuthenticated, user?.accessToken]);
}








