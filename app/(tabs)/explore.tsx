import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Dados das notas de serviço baseados na API
const serviceNotes = [
  {
    id: "c8c40a96-a875-483d-9215-415f0e71e3eb",
    number: "1402429533",
    title: "VERIFICAÇÃO SMLC",
    address:
      "AV EMB ABELARDO BUENO 3500 SL 1601, BARRA DA TIJUCA, RIO DE JANEIRO",
    installation: "420466369",
    clientName: "CITTA TELECOM LTDA",
    time: "09:00",
    status: "Concluído",
    priority: 60,
    estimatedTime: 40,
    estimatedCost: null,
    description: "Verificação SMLC - Sistema de Medição de Leitura de Consumo",
    coordinates: {
      latitude: -22.97276378,
      longitude: -43.3974463,
    },
  },
  {
    id: "1b418355-2c17-47be-a125-bcdc22c6755e",
    number: "1404507294",
    title: "RELIGA",
    address: "R NOVA 61, FAVELA ITARARE, RIO DE JANEIRO",
    installation: "412185740",
    clientName: "JAMIL VIEIRA DE OLIVEIRA",
    time: "14:00",
    status: "Aberto",
    priority: 0,
    estimatedTime: 40,
    estimatedCost: "120",
    description: "Religação de energia elétrica",
    coordinates: {
      latitude: -22.86024512,
      longitude: -43.26898816,
    },
  },
  {
    id: "ff0871a5-a897-4d70-b799-fa64d739cb48",
    number: "1400782929",
    title: "OUVIDORIA",
    address: "R ITAPECERICA 1SN FD, REALENGO, RIO DE JANEIRO",
    installation: "411445485",
    clientName: "RAQUEL MENDES MARTINS",
    time: "16:30",
    status: "Aberto",
    priority: 0,
    estimatedTime: 40,
    estimatedCost: "120",
    description: "Atendimento via ouvidoria",
    coordinates: {
      latitude: null,
      longitude: null,
    },
  },
  {
    id: "22e1dfd5-e5f2-490e-a633-8dd2c3332df0",
    number: "1404081105",
    title: "PROCESSO JUD",
    address: "R MIRANGA 477A CA 3, REALENGO, RIO DE JANEIRO",
    installation: "414271031",
    clientName: "ALEXANDRE DA SILVA MOURA",
    time: "11:00",
    status: "Aberto",
    priority: 0,
    estimatedTime: 40,
    estimatedCost: null,
    description: "Processo judicial",
    coordinates: {
      latitude: null,
      longitude: null,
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
    latitude: -22.97276378,
    longitude: -43.3974463,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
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
      const newRegion = {
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      };
      setRegion(newRegion);
    } catch (error) {
      console.error("Erro ao obter localização:", error);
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

    // Verifica se a nota anterior foi concluída
    const previousNote = serviceNotes[noteIndex - 1];
    return previousNote.status === "Concluído";
  };

  const handleNotePress = (noteId: string) => {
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

      {/* Map */}
      <View className="flex-1 bg-gray-100">
        <View className="flex-1 bg-gray-200 items-center justify-center">
          <Ionicons name="map" size={80} color="#9CA3AF" />
          <Text className="text-gray-500 text-lg font-medium mt-4">
            Mapa Interativo
          </Text>
          <Text className="text-gray-400 text-sm mt-2 text-center px-8">
            Visualize as notas de serviço no mapa
          </Text>
          
          {/* Lista de notas com coordenadas */}
          <View className="mt-6 w-full px-4">
            {serviceNotes
              .filter(task => task.coordinates.latitude && task.coordinates.longitude)
              .map((task) => (
                <TouchableOpacity
                  key={task.id}
                  className={`mb-3 p-3 rounded-lg border ${
                    task.status === "Concluído"
                      ? "bg-green-50 border-green-200"
                      : !canAccessNote(task.id)
                      ? "bg-gray-100 border-gray-300 opacity-60"
                      : "bg-blue-50 border-blue-200"
                  }`}
                  onPress={() => handleNotePress(task.id)}
                >
                  <View className="flex-row items-center">
                    <View
                      className={`w-6 h-6 rounded-full items-center justify-center mr-3 ${
                        task.status === "Concluído"
                          ? "bg-green-500"
                          : !canAccessNote(task.id)
                          ? "bg-gray-400"
                          : "bg-blue-500"
                      }`}
                    >
                      <Ionicons
                        name={
                          task.status === "Concluído"
                            ? "checkmark"
                            : !canAccessNote(task.id)
                            ? "lock-closed"
                            : "time"
                        }
                        size={14}
                        color="white"
                      />
                    </View>
                    <View className="flex-1">
                      <Text className="font-semibold text-gray-900">{task.title}</Text>
                      <Text className="text-xs text-gray-500">{task.clientName}</Text>
                      <Text className="text-xs text-gray-400">
                        {task.coordinates.latitude?.toFixed(4)}, {task.coordinates.longitude?.toFixed(4)}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
          </View>
        </View>

        {/* Map controls */}
        <View className="absolute right-4 top-4 space-y-2">
          <TouchableOpacity
            className="w-10 h-10 bg-white rounded-lg items-center justify-center shadow-lg"
            onPress={getCurrentLocation}
          >
            <Ionicons name="locate" size={20} color="#374151" />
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
              className={`rounded-xl p-4 mb-3 border ${
                task.status === "Concluído"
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
                        task.status === "Concluído"
                          ? "bg-green-100"
                          : task.status === "Em Andamento"
                          ? "bg-blue-100"
                          : "bg-yellow-100"
                      }`}
                    >
                      <Text
                        className={`text-xs font-medium ${
                          task.status === "Concluído"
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
          ))}
        </ScrollView>
      </View>
    </View>
  );
}
