import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Dados mockados das notas de serviço
const serviceNotes = [
  {
    id: 1,
    title: "Instalação de tomadas na sala",
    address: "Rua das Flores, 123 - Centro",
    time: "09:00",
    status: "not_started",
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
    status: "not_started",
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

type NoteStatus = "not_started" | "in_progress" | "completed";

interface NoteFormData {
  whatWasDone: string;
  materialsUsed: string;
  observations: string;
  attachments: string[];
  clientSignature: string;
}

export default function NoteDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [note, setNote] = useState(
    serviceNotes.find((n) => n.id === parseInt(id as string))
  );
  const [status, setStatus] = useState<NoteStatus>(
    (note?.status as NoteStatus) || "not_started"
  );
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [elapsedTime, setElapsedTime] = useState<string>("00:00:00");
  const [formData, setFormData] = useState<NoteFormData>({
    whatWasDone: "",
    materialsUsed: "",
    observations: "",
    attachments: [],
    clientSignature: "",
  });

  // Timer effect
  useEffect(() => {
    let interval: NodeJS.Timeout;

    if (status === "in_progress" && startTime) {
      interval = setInterval(() => {
        const now = new Date();
        const elapsed = now.getTime() - startTime.getTime();
        const hours = Math.floor(elapsed / (1000 * 60 * 60));
        const minutes = Math.floor((elapsed % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((elapsed % (1000 * 60)) / 1000);

        setElapsedTime(
          `${hours.toString().padStart(2, "0")}:${minutes
            .toString()
            .padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`
        );
      }, 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [status, startTime]);

  // Cache form data
  useEffect(() => {
    const loadCachedData = async () => {
      try {
        const cacheKey = `note_${id}_form_data`;
        const cached = await AsyncStorage.getItem(cacheKey);
        if (cached) {
          setFormData(JSON.parse(cached));
        }
      } catch (error) {
        console.error("Erro ao carregar dados do cache:", error);
      }
    };

    loadCachedData();
  }, [id]);

  // Save form data to cache
  const saveToCache = async (data: NoteFormData) => {
    try {
      const cacheKey = `note_${id}_form_data`;
      await AsyncStorage.setItem(cacheKey, JSON.stringify(data));
    } catch (error) {
      console.error("Erro ao salvar dados no cache:", error);
    }
  };

  const updateFormData = async (
    field: keyof NoteFormData,
    value: string | string[]
  ) => {
    const newData = { ...formData, [field]: value };
    setFormData(newData);
    await saveToCache(newData);
  };

  const getStatusColor = (status: NoteStatus) => {
    switch (status) {
      case "not_started":
        return "bg-gray-500";
      case "in_progress":
        return "bg-yellow-500";
      case "completed":
        return "bg-green-500";
      default:
        return "bg-gray-500";
    }
  };

  const getStatusText = (status: NoteStatus) => {
    switch (status) {
      case "not_started":
        return "Não Iniciada";
      case "in_progress":
        return "Iniciada";
      case "completed":
        return "Finalizada";
      default:
        return "Desconhecido";
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high":
        return "bg-red-500";
      case "medium":
        return "bg-yellow-500";
      case "low":
        return "bg-green-500";
      default:
        return "bg-gray-500";
    }
  };

  const canChangeStatus = (newStatus: NoteStatus) => {
    if (status === "not_started" && newStatus === "in_progress") return true;
    if (status === "in_progress" && newStatus === "completed") return true;
    return false;
  };

  const handleStatusChange = (newStatus: NoteStatus) => {
    if (!canChangeStatus(newStatus)) {
      Alert.alert("Erro", "Não é possível alterar o status nesta sequência");
      return;
    }

    if (newStatus === "in_progress") {
      setStartTime(new Date());
    }

    if (newStatus === "completed") {
      if (!formData.whatWasDone.trim()) {
        Alert.alert(
          "Erro",
          "É necessário preencher o campo 'O que foi realizado'"
        );
        return;
      }
    }

    setStatus(newStatus);
  };

  const handleSave = () => {
    // Aqui você salvaria os dados no backend
    Alert.alert("Sucesso", "Nota salva com sucesso!");
    router.back();
  };

  if (!note) {
    return (
      <View className="flex-1 bg-gray-50 items-center justify-center">
        <Text className="text-lg text-gray-600">Nota não encontrada</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-gray-50" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="bg-white px-6 py-4 flex-row items-center justify-between border-b border-gray-200">
        <TouchableOpacity
          onPress={() => router.back()}
          className="w-10 h-10 bg-gray-200 rounded-full items-center justify-center"
        >
          <Ionicons name="arrow-back" size={20} color="#374151" />
        </TouchableOpacity>
        <Text className="text-lg font-semibold text-gray-900">
          Detalhes da Nota
        </Text>
        <TouchableOpacity
          onPress={handleSave}
          className="w-10 h-10 bg-blue-500 rounded-full items-center justify-center"
        >
          <Ionicons name="checkmark" size={20} color="white" />
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1">
        {/* Note Info */}
        <View className="bg-white mx-6 mt-6 rounded-2xl p-6 shadow-sm">
          <View className="flex-row items-start justify-between mb-4">
            <View className="flex-1">
              <Text className="text-xl font-bold text-gray-900 mb-2">
                {note.title}
              </Text>
              <Text className="text-gray-600 mb-3">{note.description}</Text>
              <View className="flex-row items-center mb-2">
                <Ionicons name="location" size={16} color="#6B7280" />
                <Text className="text-sm text-gray-500 ml-2">
                  {note.address}
                </Text>
              </View>
              <View className="flex-row items-center">
                <Ionicons name="time" size={16} color="#6B7280" />
                <Text className="text-sm text-gray-500 ml-2">{note.time}</Text>
              </View>
            </View>
            <View className="items-end">
              <View
                className={`w-3 h-3 rounded-full mb-2 ${getPriorityColor(
                  note.priority
                )}`}
              />
              <Text className="text-xs text-gray-500 capitalize">
                {note.priority}
              </Text>
            </View>
          </View>

          {/* Status Section */}
          <View className="border-t border-gray-200 pt-4">
            <Text className="text-lg font-semibold text-gray-900 mb-4">
              Status da Nota
            </Text>

            <View className="flex-row items-center justify-between mb-4">
              <View className="flex-row items-center">
                <View
                  className={`w-4 h-4 rounded-full mr-3 ${getStatusColor(
                    status
                  )}`}
                />
                <Text className="text-base font-medium text-gray-900">
                  {getStatusText(status)}
                </Text>
              </View>
              {status === "in_progress" && (
                <Text className="text-sm font-mono text-gray-600">
                  {elapsedTime}
                </Text>
              )}
            </View>

            {/* Status Buttons */}
            <View className="flex-row space-x-3">
              <TouchableOpacity
                onPress={() => handleStatusChange("in_progress")}
                disabled={!canChangeStatus("in_progress")}
                className={`flex-1 py-3 mr-3 px-4 rounded-xl ${
                  canChangeStatus("in_progress")
                    ? "bg-yellow-500"
                    : "bg-gray-300"
                }`}
              >
                <Text
                  className={`text-center font-medium ${
                    canChangeStatus("in_progress")
                      ? "text-white"
                      : "text-gray-500"
                  }`}
                >
                  Iniciar
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => handleStatusChange("completed")}
                disabled={!canChangeStatus("completed")}
                className={`flex-1 ml-3 py-3 px-4 rounded-xl ${
                  canChangeStatus("completed") ? "bg-green-500" : "bg-gray-300"
                }`}
              >
                <Text
                  className={`text-center font-medium ${
                    canChangeStatus("completed")
                      ? "text-white"
                      : "text-gray-500"
                  }`}
                >
                  Finalizar
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Form Section - Only show if status is in_progress or completed */}
        {(status === "in_progress" || status === "completed") && (
          <View className="bg-white mx-6 mt-6 rounded-2xl p-6 shadow-sm">
            <Text className="text-lg font-semibold text-gray-900 mb-4">
              Detalhes da Execução
            </Text>

            {/* What was done */}
            <View className="mb-4">
              <Text className="text-sm font-medium text-gray-700 mb-2">
                O que foi realizado *
              </Text>
              <TextInput
                value={formData.whatWasDone}
                onChangeText={(text) => updateFormData("whatWasDone", text)}
                placeholder="Descreva o que foi realizado..."
                multiline
                numberOfLines={4}
                className="bg-gray-50 rounded-xl p-4 text-gray-900"
                textAlignVertical="top"
              />
            </View>

            {/* Materials used */}
            <View className="mb-4">
              <Text className="text-sm font-medium text-gray-700 mb-2">
                Material utilizado
              </Text>
              <TextInput
                value={formData.materialsUsed}
                onChangeText={(text) => updateFormData("materialsUsed", text)}
                placeholder="Liste os materiais utilizados..."
                multiline
                numberOfLines={3}
                className="bg-gray-50 rounded-xl p-4 text-gray-900"
                textAlignVertical="top"
              />
            </View>

            {/* Observations */}
            <View className="mb-4">
              <Text className="text-sm font-medium text-gray-700 mb-2">
                Observações adicionais
              </Text>
              <TextInput
                value={formData.observations}
                onChangeText={(text) => updateFormData("observations", text)}
                placeholder="Adicione observações importantes..."
                multiline
                numberOfLines={3}
                className="bg-gray-50 rounded-xl p-4 text-gray-900"
                textAlignVertical="top"
              />
            </View>

            {/* Attachments */}
            <View className="mb-4">
              <Text className="text-sm font-medium text-gray-700 mb-2">
                Anexos (Fotos/Vídeos)
              </Text>
              <TouchableOpacity className="bg-gray-50 rounded-xl p-4 border-2 border-dashed border-gray-300 items-center">
                <Ionicons name="camera" size={24} color="#9CA3AF" />
                <Text className="text-gray-500 mt-2">
                  Adicionar fotos ou vídeos
                </Text>
              </TouchableOpacity>
            </View>

            {/* Client Signature */}
            <View className="mb-4">
              <Text className="text-sm font-medium text-gray-700 mb-2">
                Assinatura do Cliente
              </Text>
              <TouchableOpacity className="bg-gray-50 rounded-xl p-4 border-2 border-dashed border-gray-300 items-center">
                <Ionicons name="create" size={24} color="#9CA3AF" />
                <Text className="text-gray-500 mt-2">Capturar assinatura</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
      
      {/* Bottom spacing */}
      <View style={{ height: insets.bottom + 20 }} />
    </View>
  );
}
