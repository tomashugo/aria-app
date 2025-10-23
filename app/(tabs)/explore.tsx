import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Dados mockados das notas de serviço com coordenadas
const serviceNotes = [
  {
    id: 1,
    title: "Instalação de tomadas na sala",
    address: "Rua das Flores, 123 - Centro",
    time: "09:00",
    status: "pending",
    priority: "high",
    description: "Instalar 3 tomadas na parede da sala de estar",
    coordinates: {
      latitude: -23.5505,
      longitude: -46.6333,
    },
  },
  {
    id: 2,
    title: "Manutenção do quadro elétrico",
    address: "Av. Principal, 456 - Bairro Novo",
    time: "14:00",
    status: "pending",
    priority: "medium",
    description: "Verificar e ajustar disjuntores do quadro principal",
    coordinates: {
      latitude: -23.5515,
      longitude: -46.6343,
    },
  },
  {
    id: 3,
    title: "Troca de lâmpadas LED",
    address: "Rua da Luz, 789 - Jardim",
    time: "16:30",
    status: "completed",
    priority: "low",
    description: "Substituir 5 lâmpadas fluorescentes por LED",
    coordinates: {
      latitude: -23.5525,
      longitude: -46.6353,
    },
  },
];

export default function MapScreen() {
  const router = useRouter();
  const [location, setLocation] = useState<Location.LocationObject | null>(
    null
  );
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [region, setRegion] = useState({
    latitude: -23.5505,
    longitude: -46.6333,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  });
  const insets = useSafeAreaInsets();

  useEffect(() => {
    getCurrentLocation();
  }, []);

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
      setRegion({
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      });
    } catch (error) {
      console.error("Erro ao obter localização:", error);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high":
        return "#EF4444";
      case "medium":
        return "#F59E0B";
      case "low":
        return "#10B981";
      default:
        return "#6B7280";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return "checkmark-circle";
      case "pending":
        return "time";
      default:
        return "help-circle";
    }
  };

  return (
    <View className="flex-1 bg-gray-50" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="pt-8 pb-4 px-6 bg-white flex-row items-center justify-between">
        <TouchableOpacity className="w-10 h-10 bg-black rounded-full items-center justify-center">
          <Ionicons name="arrow-back" size={20} color="white" />
        </TouchableOpacity>
        <Text className="text-lg font-semibold text-gray-900">
          Notas de Serviço
        </Text>
        <TouchableOpacity className="w-10 h-10 bg-gray-200 rounded-full items-center justify-center">
          <Ionicons name="ellipsis-horizontal" size={20} color="#374151" />
        </TouchableOpacity>
      </View>

      {/* Map Placeholder */}
      <View className="flex-1 bg-gray-100">
        <View className="flex-1 bg-gray-200 items-center justify-center">
          <Ionicons name="map" size={80} color="#9CA3AF" />
          <Text className="text-gray-500 text-lg font-medium mt-4">
            Mapa em Desenvolvimento
          </Text>
          <Text className="text-gray-400 text-sm mt-2 text-center px-8">
            A funcionalidade de mapa será implementada em breve
          </Text>
        </View>

        {/* Map controls */}
        <View className="absolute right-4 top-4 space-y-2">
          <TouchableOpacity
            className="w-10 h-10 bg-white rounded-lg items-center justify-center shadow-lg"
            onPress={getCurrentLocation}
          >
            <Ionicons name="locate" size={20} color="#374151" />
          </TouchableOpacity>
          <TouchableOpacity className="w-10 h-10 bg-white rounded-lg items-center justify-center shadow-lg">
            <Ionicons name="add" size={20} color="#374151" />
          </TouchableOpacity>
          <TouchableOpacity className="w-10 h-10 bg-white rounded-lg items-center justify-center shadow-lg">
            <Ionicons name="remove" size={20} color="#374151" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Service Notes List */}
      <View className="bg-white rounded-t-3xl shadow-lg max-h-80">
        <View className="w-12 h-1 bg-gray-300 rounded-full mx-auto mt-2 mb-4" />

        <ScrollView className="px-6 pb-6">
          <Text className="text-lg font-semibold text-gray-900 mb-4">
            Notas de Serviço no Mapa
          </Text>

          {serviceNotes.map((task) => (
            <TouchableOpacity
              key={task.id}
              className="bg-gray-50 rounded-xl p-4 mb-3 border border-gray-200"
              onPress={() => router.push(`/note-detail/${task.id}`)}
            >
              <View className="flex-row items-start">
                <View
                  className={`w-4 h-4 rounded-full mr-3 mt-1`}
                  style={{ backgroundColor: getPriorityColor(task.priority) }}
                />
                <View className="flex-1">
                  <Text className="text-base font-semibold text-gray-900 mb-1">
                    {task.title}
                  </Text>
                  <Text className="text-sm text-gray-600 mb-2">
                    {task.description}
                  </Text>
                  <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center">
                      <Ionicons name="location" size={14} color="#6B7280" />
                      <Text className="text-xs text-gray-500 ml-1">
                        {task.address}
                      </Text>
                    </View>
                    <View className="flex-row items-center">
                      <Ionicons name="time" size={14} color="#6B7280" />
                      <Text className="text-xs text-gray-500 ml-1">
                        {task.time}
                      </Text>
                    </View>
                  </View>
                  <View className="flex-row items-center mt-2">
                    <View
                      className={`px-2 py-1 rounded-full ${
                        task.status === "completed"
                          ? "bg-green-100"
                          : "bg-yellow-100"
                      }`}
                    >
                      <Text
                        className={`text-xs font-medium ${
                          task.status === "completed"
                            ? "text-green-800"
                            : "text-yellow-800"
                        }`}
                      >
                        {task.status === "completed" ? "Concluída" : "Pendente"}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}
