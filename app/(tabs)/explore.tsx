import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { useAuth } from "../../contexts/AuthContext";
import { useBdi } from "../../contexts/BdiContext";
import { useSyncManager } from "../../hooks/use-sync-manager";
import { canAccessNextByPreviousStatus, isOrderFinalizedStatus } from "../../utils/order-status";

// Interface para mapear dados da API para o formato da UI
interface ServiceNote {
  id: string;
  number: string;
  title: string;
  address: string | null;
  installation: string;
  clientName: string;
  time: string;
  status: string;
  priority: number;
  estimatedTime: number;
  estimatedCost: string | null;
  description: string;
  createdAt: string;
  note: string | null;
  coordinates: {
    latitude: number | null;
    longitude: number | null;
  };
}

export default function MapScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const {
    orders,
    isLoading,
    error,
    loadServiceBasketToday,
    clearError,
    clearCache,
  } = useBdi();
  const [location, setLocation] = useState<Location.LocationObject | null>(
    null
  );
  const [isMapLoading, setIsMapLoading] = useState(true);
  const webViewRef = useRef<WebView>(null);
  const insets = useSafeAreaInsets();
  // Callback para recarregar dados quando a sincronização automática completar
  const handleSyncComplete = useCallback(() => {
    loadServiceBasketToday();
  }, [loadServiceBasketToday]);

  const { syncNow, syncStatus, isOnline } = useSyncManager({
    onSyncComplete: handleSyncComplete,
  });
  const [refreshing, setRefreshing] = useState(false);
  

  // Função para mapear dados da API para o formato da UI
  const mapOrderToServiceNote = (order: any): ServiceNote => {
    return {
      id: order.id,
      number: order.number,
      title: order.serviceType.name,
      address: order.consumerUnit.address,
      installation: order.consumerUnit.installation,
      clientName: order.consumerUnit.partner.name,
      time: new Date(order.createdAt).toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      status: order.status.name,
      priority: order.serviceType.priority,
      estimatedTime: order.serviceType.estimatedTimeMin,
      estimatedCost: order.serviceType.estimatedCost,
      description: order.serviceType.name,
      createdAt: order.createdAt,
      note: order.note,
      coordinates: {
        latitude: order.consumerUnit.latitude,
        longitude: order.consumerUnit.longitude,
      },
    };
  };

  // Mapear orders para serviceNotes
  const serviceNotes: ServiceNote[] = orders.map(mapOrderToServiceNote);
  

  useEffect(() => {
    getCurrentLocation();
    // Carregar service basket do dia atual se ainda não foram carregados
    if (orders.length === 0 && !isLoading) {
      loadServiceBasketToday();
    }
  }, []);

  const handleRefreshData = async () => {
    setRefreshing(true);
    
    try {
      // Sempre tentar sincronizar quando online (syncStatus.pendingOrders pode estar desatualizado)
      if (isOnline) {
        await syncNow();
        // Após a sincronização, os status locais já foram atualizados pelo syncService.updateLocalOrderStatus
        // NÃO limpar o cache aqui, pois queremos manter os status atualizados localmente
      }
      
      // loadServiceBasketToday vai:
      // - Se online: buscar da API e atualizar cache
      // - Se offline: usar dados do cache (que podem ter sido atualizados pelo sync)
      await loadServiceBasketToday();
    } finally {
      setRefreshing(false);
    }
  };

  const getCurrentLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permissão negada",
          "Permissão para acessar localização foi negada"
        );
        return;
      }

      const currentLocation = await Location.getCurrentPositionAsync({});
      setLocation(currentLocation);

      // Centraliza o mapa na localização do usuário
      if (webViewRef.current) {
        webViewRef.current.postMessage(
          JSON.stringify({
            type: "centerMap",
            lat: currentLocation.coords.latitude,
            lng: currentLocation.coords.longitude,
          })
        );
      } else {
        setTimeout(() => {
          if (webViewRef.current) {
            webViewRef.current.postMessage(
              JSON.stringify({
                type: "centerMap",
                lat: currentLocation.coords.latitude,
                lng: currentLocation.coords.longitude,
              })
            );
          }
        }, 1000);
      }
    } catch (error) {
      // Erro silencioso ao obter localização
    }
  };

  const getPriorityColor = (priority: number) => {
    if (priority >= 60) {
      return "#EF4444"; // Alta prioridade
    } else if (priority >= 30) {
      return "#F59E0B"; // Média prioridade
    } else {
      return "#10B981"; // Baixa prioridade
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "Concluído":
      case "Finalizado":
        return "checkmark-circle";
      case "Aberto":
        return "time";
      case "Em Andamento":
        return "play-circle";
      default:
        return "help-circle";
    }
  };

  const canAccessNote = (noteId: string) => {
    const noteIndex = serviceNotes.findIndex((note) => note.id === noteId);

    // Se a nota não existe, não pode acessar
    if (noteIndex === -1) return false;

    // Se é a primeira nota, sempre pode acessar
    if (noteIndex === 0) return true;

    // Verifica se a nota anterior foi concluída ou não inspecionada (incluindo status pendente de sync)
    const previousNote = serviceNotes[noteIndex - 1];
    return canAccessNextByPreviousStatus(previousNote.status);
  };

  const isNoteFinalized = (noteId: string) => {
    const note = serviceNotes.find((note) => note.id === noteId);
    return isOrderFinalizedStatus(note?.status);
  };

  const handleNotePress = (noteId: string) => {
    // Não permitir abrir notas já finalizadas
    if (isNoteFinalized(noteId)) {
      Alert.alert(
        "Nota Finalizada",
        "Esta nota já foi finalizada e não pode mais ser editada.",
        [{ text: "OK" }]
      );
      return;
    }

    if (canAccessNote(noteId)) {
      router.push(`/note-detail/${noteId}`);
    } else {
      Alert.alert(
        "Ordem de Execução",
        "As notas devem ser executadas na ordem",
        [{ text: "OK" }]
      );
    }
  };

  // Função para escapar strings para uso em JavaScript
  const escapeString = (str: string | null) => {
    if (!str || str === null) return "";
    return str
      .replace(/\\/g, "\\\\")
      .replace(/"/g, '\\"')
      .replace(/\n/g, "\\n")
      .replace(/\r/g, "\\r");
  };

  // Função para gerar HTML do Google Maps com marcadores
  const generateMapHTML = () => {
    const validNotes = serviceNotes.filter(
      (note) => note.coordinates.latitude && note.coordinates.longitude
    );

    const markers = validNotes
      .map((note, index) => {
        const canAccess = canAccessNote(note.id);
        const isFinalized = isOrderFinalizedStatus(note.status);
        const color = isFinalized
          ? "#10B981"
          : !canAccess
          ? "#9CA3AF"
          : "#3B82F6";
        const icon = isFinalized
          ? "checkmark"
          : !canAccess
          ? "lock"
          : String(index + 1);

        return `{
  lat: ${note.coordinates.latitude},
  lng: ${note.coordinates.longitude},
  id: "${note.id}",
  title: "${escapeString(note.title)}",
  description: "${escapeString(note.clientName)}",
  address: "${escapeString(note.address)}",
  status: "${note.status}",
  number: "${note.number}",
  color: "${color}",
  icon: "${icon}",
  canAccess: ${canAccess}
}`;
      })
      .join(",");

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
          <meta name="apple-mobile-web-app-capable" content="yes">
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body, html { height: 100%; width: 100%; overflow: hidden; background: #f3f4f6; }
            #map { height: 100%; width: 100%; }
            #loading {
              position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
              font-family: -apple-system, sans-serif; color: #6B7280; font-size: 14px;
            }
          </style>
        </head>
        <body>
          <div id="loading">Carregando mapa...</div>
          <div id="map"></div>
          <script>
            let map;
            let markers = [];
            let userMarker = null;
            
            const markersData = [${markers}];
            
            window.initMap = function() {
              
              const loading = document.getElementById('loading');
              if (loading) loading.style.display = 'none';
              
              // Centro padrão (Rio de Janeiro)
              const defaultCenter = { lat: -22.9068, lng: -43.1729 };
              
              map = new google.maps.Map(document.getElementById("map"), {
                zoom: 11,
                center: defaultCenter,
                mapTypeControl: true,
                streetViewControl: false,
                fullscreenControl: false,
                zoomControl: true,
                mapTypeId: 'roadmap',
                gestureHandling: 'greedy'
              });
              
              // Criar bounds para ajustar zoom automaticamente
              const bounds = new google.maps.LatLngBounds();
              
              // Criar marcadores
              markersData.forEach(function(markerData, idx) {
                
                const marker = new google.maps.Marker({
                  position: { lat: markerData.lat, lng: markerData.lng },
                  map: map,
                  title: markerData.title,
                  icon: {
                    path: google.maps.SymbolPath.CIRCLE,
                    scale: 12,
                    fillColor: markerData.color,
                    fillOpacity: 1,
                    strokeColor: '#FFFFFF',
                    strokeWeight: 3,
                  },
                  label: {
                    text: String(markerData.icon),
                    color: '#FFFFFF',
                    fontSize: '12px',
                    fontWeight: 'bold'
                  }
                });
                
                const infoWindow = new google.maps.InfoWindow({
                  content: \`
                    <div style="padding: 12px; font-family: -apple-system, sans-serif; min-width: 200px;">
                      <div style="font-weight: bold; color: \${markerData.color}; font-size: 16px; margin-bottom: 8px;">
                        \${markerData.title}
                      </div>
                      <div style="color: #6B7280; font-size: 12px; margin-bottom: 4px;">
                        📋 #\${markerData.number}
                      </div>
                      <div style="color: #374151; font-size: 13px; margin-bottom: 4px;">
                        👤 \${markerData.description}
                      </div>
                      <div style="color: #6B7280; font-size: 12px; margin-bottom: 8px;">
                        📍 \${markerData.address}
                      </div>
                      <div style="display: inline-block; padding: 4px 8px; border-radius: 12px; background: \${markerData.color}20; color: \${markerData.color}; font-size: 11px; font-weight: 600;">
                        \${markerData.status}
                      </div>
                    </div>
                  \`
                });
                
                marker.addListener('click', function() {
                  infoWindow.open(map, marker);
                  // Enviar mensagem para React Native
                  if (markerData.canAccess) {
                    window.ReactNativeWebView.postMessage(JSON.stringify({
                      type: 'markerClick',
                      noteId: markerData.id
                    }));
                  } else {
                    window.ReactNativeWebView.postMessage(JSON.stringify({
                      type: 'lockedNote',
                      noteId: markerData.id
                    }));
                  }
                });
                
                markers.push(marker);
                
                // Adicionar posição do marcador aos bounds
                bounds.extend(new google.maps.LatLng(markerData.lat, markerData.lng));
              });
              
              // Ajustar o mapa para mostrar todos os marcadores
              if (markersData.length > 0) {
                
                map.fitBounds(bounds, {
                  top: 50,
                  right: 30,
                  bottom: 200, // Espaço para a lista de notas
                  left: 30
                });
                
                // Ajustar zoom após o fitBounds
                setTimeout(function() {
                  const currentZoom = map.getZoom();
                  // Garantir zoom mínimo e máximo
                  if (currentZoom > 14) {
                    map.setZoom(14);
                  } else if (currentZoom < 11) {
                    map.setZoom(11);
                  }
                }, 100);
              }
            };
            
            // Receber mensagens do React Native
            window.addEventListener('message', function(event) {
              try {
                const data = JSON.parse(event.data);
                
                if (data.type === 'centerMap' && map) {
                  const newCenter = { lat: data.lat, lng: data.lng };
                  
                  // Adicionar ou atualizar marcador do usuário
                  if (userMarker) {
                    userMarker.setPosition(newCenter);
                  } else {
                    userMarker = new google.maps.Marker({
                      position: newCenter,
                      map: map,
                      title: 'Sua localização',
                      icon: {
                        path: google.maps.SymbolPath.CIRCLE,
                        scale: 10,
                        fillColor: '#2563EB',
                        fillOpacity: 1,
                        strokeColor: '#FFFFFF',
                        strokeWeight: 4,
                      },
                      zIndex: 1000
                    });
                  }
                  
                  // Recalcular bounds incluindo a localização do usuário e todos os marcadores
                  const newBounds = new google.maps.LatLngBounds();
                  
                  // Adicionar localização do usuário
                  newBounds.extend(new google.maps.LatLng(data.lat, data.lng));
                  
                  // Adicionar todos os marcadores das notas
                  markersData.forEach(function(markerData) {
                    newBounds.extend(new google.maps.LatLng(markerData.lat, markerData.lng));
                  });
                  
                  // Ajustar o mapa para mostrar tudo com padding
                  map.fitBounds(newBounds, {
                    top: 50,
                    right: 30,
                    bottom: 200, // Espaço para a lista de notas
                    left: 30
                  });
                  
                  // Garantir zoom apropriado após ajuste
                  setTimeout(function() {
                    const currentZoom = map.getZoom();
                    if (currentZoom > 14) {
                      map.setZoom(14);
                    } else if (currentZoom < 11) {
                      map.setZoom(11);
                    }
                  }, 100);
                }
                
                if (data.type === 'zoom' && map) {
                  const currentZoom = map.getZoom();
                  map.setZoom(currentZoom + data.delta);
                }
              } catch (e) {
                // Erro silencioso ao processar mensagem
              }
            });
          </script>
          <script 
            src="https://maps.googleapis.com/maps/api/js?key=${process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY}&callback=initMap&libraries=places&v=weekly" 
            async 
            defer
          ></script>
        </body>
      </html>
    `;
  };

  // Loading state
  if (isLoading && orders.length === 0) {
    return (
      <View
        className="flex-1 bg-gray-50 items-center justify-center"
        style={{ paddingTop: insets.top }}
      >
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text className="text-gray-600 mt-4">
          Carregando notas de serviço...
        </Text>
      </View>
    );
  }

  // Error state
  if (error) {
    return (
      <View
        className="flex-1 bg-gray-50 items-center justify-center px-6"
        style={{ paddingTop: insets.top }}
      >
        <Ionicons name="alert-circle" size={48} color="#DC2626" />
        <Text className="text-lg font-semibold text-gray-900 mt-4 mb-2">
          Erro ao carregar
        </Text>
        <Text className="text-gray-600 text-center mb-6">{error}</Text>
        <View className="flex-row space-x-3">
          <TouchableOpacity
            onPress={clearError}
            className="bg-gray-500 px-6 py-3 rounded-lg flex-1"
          >
            <Text className="text-white font-medium text-center">Fechar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={loadServiceBasketToday}
            className="bg-blue-500 px-6 py-3 rounded-lg flex-1"
          >
            <Text className="text-white font-medium text-center">
              Tentar novamente
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-50" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="pt-8 pb-4 px-6 bg-white flex-row items-center justify-between">
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-10 h-10 bg-black rounded-full items-center justify-center"
        >
          <Ionicons name="arrow-back" size={20} color="white" />
        </TouchableOpacity>
        <View className="flex-1 items-center">
          <Text className="text-lg font-semibold text-gray-900">
            Notas de Serviço
          </Text>
          <Text className="text-xs text-gray-600">{user?.name}</Text>
        </View>
        <TouchableOpacity
          onPress={handleRefreshData}
          className="w-10 h-10 bg-blue-500 rounded-full items-center justify-center"
        >
          <Ionicons name="refresh" size={20} color="white" />
        </TouchableOpacity>
      </View>

      {/* Map */}
      <View className="flex-1">
        {isMapLoading && (
          <View className="absolute inset-0 items-center justify-center z-10 bg-white">
            <ActivityIndicator size="large" color="#3B82F6" />
            <Text className="text-gray-600 mt-3 text-sm font-medium">
              Carregando Google Maps...
            </Text>
            <View className="bg-blue-100 px-4 py-2 rounded-full mt-2">
              <Text className="text-xs font-bold text-blue-700">
                🌍 WebView - Não é mapa nativo
              </Text>
            </View>
          </View>
        )}

        <WebView
          ref={webViewRef}
          originWhitelist={["*"]}
          source={{ html: generateMapHTML() }}
          style={{ flex: 1 }}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          startInLoadingState={true}
          scalesPageToFit={true}
          scrollEnabled={true}
          bounces={false}
          allowsInlineMediaPlayback={true}
          geolocationEnabled={true}
          onLoadStart={() => {
            setIsMapLoading(true);
          }}
          onLoadEnd={() => {
            setIsMapLoading(false);

            // Enviar localização para o WebView após carregamento
            if (location) {
              setTimeout(() => {
                if (webViewRef.current) {
                  webViewRef.current.postMessage(
                    JSON.stringify({
                      type: "centerMap",
                      lat: location.coords.latitude,
                      lng: location.coords.longitude,
                    })
                  );
                }
              }, 500);
            }
          }}
          onError={(syntheticEvent) => {
            const { nativeEvent } = syntheticEvent;
            // Erro silencioso do WebView
            setIsMapLoading(false);
          }}
          onMessage={(event) => {
            try {
              const data = JSON.parse(event.nativeEvent.data);

              if (data.type === "markerClick") {
                handleNotePress(data.noteId);
              } else if (data.type === "lockedNote") {
                // Apenas log, sem alerta - o balão já mostra as informações
              }
            } catch (error) {
              // Erro silencioso ao processar mensagem
            }
          }}
        />

        {/* Map controls */}
        <View className="absolute right-4 top-4 space-y-2">
          <TouchableOpacity
            className="w-12 h-12 bg-white rounded-lg items-center justify-center shadow-lg"
            onPress={getCurrentLocation}
          >
            <Ionicons name="locate" size={24} color="#3B82F6" />
          </TouchableOpacity>
          <TouchableOpacity
            className="w-12 h-12 bg-white rounded-lg items-center justify-center shadow-lg"
            onPress={() => {
              if (webViewRef.current) {
                webViewRef.current.postMessage(
                  JSON.stringify({ type: "zoom", delta: 1 })
                );
              }
            }}
          >
            <Ionicons name="add" size={24} color="#374151" />
          </TouchableOpacity>
          <TouchableOpacity
            className="w-12 h-12 bg-white rounded-lg items-center justify-center shadow-lg"
            onPress={() => {
              if (webViewRef.current) {
                webViewRef.current.postMessage(
                  JSON.stringify({ type: "zoom", delta: -1 })
                );
              }
            }}
          >
            <Ionicons name="remove" size={24} color="#374151" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Service Notes List */}
      <View className="bg-white rounded-t-3xl shadow-lg max-h-80">
        <View className="w-12 h-1 bg-gray-300 rounded-full mx-auto mt-2 mb-4" />

        <ScrollView 
          className="px-6 pb-6"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefreshData}
              colors={["#3B82F6"]}
              tintColor="#3B82F6"
            />
          }
        >
          <Text className="text-lg font-semibold text-gray-900 mb-4">
            Notas de Serviço no Mapa
          </Text>

          {serviceNotes.length === 0 ? (
            <View className="items-center py-8">
              <Ionicons name="map-outline" size={48} color="#9CA3AF" />
              <Text className="text-gray-600 text-center mt-4">
                Nenhuma nota de serviço encontrada
              </Text>
              <TouchableOpacity
                onPress={loadServiceBasketToday}
                className="bg-blue-500 px-6 py-3 rounded-lg mt-4"
              >
                <Text className="text-white font-medium">
                  Carregar Service Basket
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            serviceNotes.map((task) => {
              const taskIsFinalized = isOrderFinalizedStatus(task.status);
              return (
              <TouchableOpacity
                key={task.id}
                className={`rounded-xl p-4 mb-3 border ${
                  taskIsFinalized
                    ? "bg-green-50 border-green-200"
                    : !canAccessNote(task.id)
                    ? "bg-gray-100 border-gray-300 opacity-60"
                    : "bg-gray-50 border-gray-200"
                }`}
                onPress={() => handleNotePress(task.id)}
              >
                <View className="flex-row items-start">
                  <View
                    className={`w-4 h-4 rounded-full mr-3 mt-1`}
                    style={{ backgroundColor: getPriorityColor(task.priority) }}
                  />
                  <View className="flex-1">
                    <View className="flex-row items-start justify-between mb-1">
                      <Text className="text-base font-semibold text-gray-900 flex-1">
                        {task.title}
                      </Text>
                      <Text className="text-xs text-gray-500 ml-2">
                        #{task.number}
                      </Text>
                    </View>
                    <Text className="text-sm text-gray-600 mb-2">
                      {task.description}
                    </Text>
                    <Text className="text-xs text-gray-500 mb-2">
                      Cliente: {task.clientName}
                    </Text>
                    <View className="flex-row items-center">
                      <Ionicons name="location" size={14} color="#6B7280" />
                      <Text
                        className="text-xs text-gray-500 ml-1 flex-1"
                        numberOfLines={1}
                      >
                        {task.address}
                      </Text>
                    </View>
                    <View className="flex-row items-center mt-2">
                      <View
                        className={`px-2 py-1 rounded-full ${
                          taskIsFinalized
                            ? "bg-green-100"
                            : task.status === "Em Andamento"
                            ? "bg-blue-100"
                            : "bg-yellow-100"
                        }`}
                      >
                        <Text
                          className={`text-xs font-medium ${
                            taskIsFinalized
                              ? "text-green-800"
                              : task.status === "Em Andamento"
                              ? "text-blue-800"
                              : "text-yellow-800"
                          }`}
                        >
                          {task.status}
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            );
            })
          )}
        </ScrollView>
      </View>
    </View>
  );
}
