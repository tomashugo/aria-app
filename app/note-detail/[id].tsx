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

// Dados das notas de serviço baseados na API
const serviceNotes = [
  {
    id: "c8c40a96-a875-483d-9215-415f0e71e3eb",
    number: "1402429533",
    title: "VERIFICAÇÃO SMLC",
    address: "AV EMB ABELARDO BUENO 3500 SL 1601, BARRA DA TIJUCA, RIO DE JANEIRO",
    installation: "420466369",
    clientName: "CITTA TELECOM LTDA",
    time: "09:00",
    status: "not_started",
    priority: 60,
    estimatedTime: 40,
    estimatedCost: null,
    description: "Verificação SMLC - Sistema de Medição de Leitura de Consumo",
    createdAt: "2025-10-21T01:48:51.321Z",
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
    status: "not_started",
    priority: 0,
    estimatedTime: 40,
    estimatedCost: "120",
    description: "Religação de energia elétrica",
    createdAt: "2025-10-21T01:48:51.344Z",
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
    status: "not_started",
    priority: 0,
    estimatedTime: 40,
    estimatedCost: "120",
    description: "Atendimento via ouvidoria",
    createdAt: "2025-10-21T01:48:51.364Z",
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
    status: "not_started",
    priority: 0,
    estimatedTime: 40,
    estimatedCost: null,
    description: "Processo judicial",
    createdAt: "2025-10-21T01:48:51.385Z",
    coordinates: {
      latitude: null,
      longitude: null,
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
    serviceNotes.find((n) => n.id === id)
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

  const getPriorityColor = (priority: number) => {
    if (priority >= 60) {
      return "bg-red-500"; // Alta prioridade
    } else if (priority >= 30) {
      return "bg-yellow-500"; // Média prioridade
    } else {
      return "bg-green-500"; // Baixa prioridade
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
              <View className="flex-row items-start justify-between mb-2">
                <Text className="text-xl font-bold text-gray-900 flex-1">
                  {note.title}
                </Text>
                <Text className="text-sm text-gray-500 ml-2">
                  #{note.number}
                </Text>
              </View>
              <Text className="text-gray-600 mb-3">{note.description}</Text>
              <Text className="text-sm text-gray-500 mb-3">
                <Text className="font-medium">Cliente:</Text> {note.clientName}
              </Text>
              <Text className="text-sm text-gray-500 mb-3">
                <Text className="font-medium">Instalação:</Text> {note.installation}
              </Text>
              <View className="flex-row items-center mb-2">
                <Ionicons name="location" size={16} color="#6B7280" />
                <Text className="text-sm text-gray-500 ml-2 flex-1">
                  {note.address}
                </Text>
              </View>
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center">
                  <Ionicons name="time" size={16} color="#6B7280" />
                  <Text className="text-sm text-gray-500 ml-2">{note.time}</Text>
                </View>
                {note.estimatedCost && (
                  <Text className="text-sm text-green-600 font-medium">
                    R$ {note.estimatedCost}
                  </Text>
                )}
              </View>
            </View>
            <View className="items-end">
              <View
                className={`w-3 h-3 rounded-full mb-2 ${getPriorityColor(
                  note.priority
                )}`}
              />
              <Text className="text-xs text-gray-500">
                Prioridade {note.priority >= 60 ? "Alta" : note.priority >= 30 ? "Média" : "Baixa"}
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
