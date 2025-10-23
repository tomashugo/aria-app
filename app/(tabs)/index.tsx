import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Dados das notas de serviço baseados na API
const serviceNotes = [
  {
    id: "c8c40a96-a875-483d-9215-415f0e71e3eb",
    number: "1402429533",
    title: "INSTALAÇÃO DE IP",
    address:
      "AV EMB ABELARDO BUENO 3500 SL 1601, BARRA DA TIJUCA, RIO DE JANEIRO",
    installation: "420466369",
    clientName: "CITTA TELECOM LTDA",
    time: "09:00",
    status: "Concluído",
    priority: 60,
    estimatedTime: 40,
    estimatedCost: null,
    description: "Instalação de Iluminação Pública",
    createdAt: "2025-10-21T01:48:51.321Z",
    coordinates: {
      latitude: -22.97276378,
      longitude: -43.3974463,
    },
  },
  {
    id: "1b418355-2c17-47be-a125-bcdc22c6755e",
    number: "1404507294",
    title: "MANUTENÇÃO DE IP",
    address: "R NOVA 61, FAVELA ITARARE, RIO DE JANEIRO",
    installation: "412185740",
    clientName: "JAMIL VIEIRA DE OLIVEIRA",
    time: "14:00",
    status: "Aberto",
    priority: 0,
    estimatedTime: 40,
    estimatedCost: "120",
    description: "Manutenção de Iluminação Pública",
    createdAt: "2025-10-21T01:48:51.344Z",
    coordinates: {
      latitude: -22.86024512,
      longitude: -43.26898816,
    },
  },
  {
    id: "ff0871a5-a897-4d70-b799-fa64d739cb48",
    number: "1400782929",
    title: "REMOÇÃO DE IP",
    address: "R ITAPECERICA 1SN FD, REALENGO, RIO DE JANEIRO",
    installation: "411445485",
    clientName: "RAQUEL MENDES MARTINS",
    time: "16:30",
    status: "Aberto",
    priority: 0,
    estimatedTime: 40,
    estimatedCost: "120",
    description: "Remoção de Iluminação Pública",
    createdAt: "2025-10-21T01:48:51.364Z",
    coordinates: {
      latitude: null,
      longitude: null,
    },
  },
  {
    id: "22e1dfd5-e5f2-490e-a633-8dd2c3332df0",
    number: "1404081105",
    title: "MANUTENÇÃO DE REATORES",
    address: "R MIRANGA 477A CA 3, REALENGO, RIO DE JANEIRO",
    installation: "414271031",
    clientName: "ALEXANDRE DA SILVA MOURA",
    time: "11:00",
    status: "Aberto",
    priority: 0,
    estimatedTime: 40,
    estimatedCost: null,
    description: "Manutenção de Reatores",
    createdAt: "2025-10-21T01:48:51.385Z",
    coordinates: {
      latitude: null,
      longitude: null,
    },
  },
];

export default function HomeScreen() {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const insets = useSafeAreaInsets();

  const today = new Date();
  const dayNames = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const monthNames = [
    "Jan",
    "Fev",
    "Mar",
    "Abr",
    "Mai",
    "Jun",
    "Jul",
    "Ago",
    "Set",
    "Out",
    "Nov",
    "Dez",
  ];

  const pendingTasks = serviceNotes.filter((task) => task.status === "Aberto");
  const completedTasks = serviceNotes.filter(
    (task) => task.status === "Concluído"
  );
  const progressPercentage = Math.round(
    (completedTasks.length / serviceNotes.length) * 100
  );

  const getPriorityColor = (priority: number) => {
    if (priority >= 60) {
      return "bg-red-500"; // Alta prioridade
    } else if (priority >= 30) {
      return "bg-yellow-500"; // Média prioridade
    } else {
      return "bg-green-500"; // Baixa prioridade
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
      <View className="pt-10 pb-6 bg-white">
        <View className="flex-row items-center justify-between mb-6">
          <View className="pl-6">
            <Text className="text-2xl font-bold text-gray-900 mb-2">
              Olá 👋 Eletricista
            </Text>
            <Text className="text-gray-600">Bem-vindo de volta!</Text>
          </View>
          <View className="flex-row items-center space-x-2 -mr-2">
            <TouchableOpacity 
              onPress={() => router.push("/notifications")}
              className="w-10 h-10 bg-gray-200 rounded-full items-center justify-center relative"
            >
              <Ionicons name="notifications" size={20} color="#374151" />
              <View className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full" />
            </TouchableOpacity>
            <Image
              source={{ uri: "https://via.placeholder.com/40" }}
              className="w-10 h-10 rounded-full"
            />
          </View>
        </View>

        {/* Calendar */}
        <View className="flex-row gap-2 px-6">
          {Array.from({ length: 7 }, (_, i) => {
            const date = new Date(today);
            date.setDate(today.getDate() - (6 - i)); // 6 dias anteriores + hoje
            const isToday = date.toDateString() === today.toDateString();

            return (
              <TouchableOpacity
                key={i}
                className={`flex-1 items-center py-4 px-2 rounded-xl ${
                  isToday ? "bg-blue-500" : "bg-gray-100"
                }`}
                onPress={() => setSelectedDate(date)}
              >
                <Text
                  className={`text-xs font-medium mb-1 ${
                    isToday ? "text-white" : "text-gray-600"
                  }`}
                >
                  {dayNames[date.getDay()]}
                </Text>
                <Text
                  className={`text-lg font-bold mb-2 ${
                    isToday ? "text-white" : "text-gray-900"
                  }`}
                >
                  {date.getDate()}
                </Text>
                <View
                  className={`w-2 h-2 rounded-full ${
                    i % 2 === 0 ? "bg-orange-500" : "bg-green-500"
                  }`}
                />
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <ScrollView className="flex-1 px-6 pt-6">
        {/* Tasks Summary */}
        <View className="bg-white rounded-2xl p-6 mb-8 shadow-sm">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center flex-1">
              <View className="w-10 h-10 bg-blue-100 rounded-lg items-center justify-center mr-4">
                <Ionicons name="clipboard" size={18} color="#3B82F6" />
              </View>
              <View className="flex-1">
                <Text className="text-lg font-bold text-gray-900 mb-1">
                  {pendingTasks.length} tarefas hoje
                </Text>
                <Text className="text-gray-600 text-sm">
                  Você tem {pendingTasks.length} tarefas para fazer hoje
                </Text>
              </View>
            </View>
            <View className="items-center ml-4">
              <View className="w-14 h-14 rounded-full border-4 border-red-200 items-center justify-center">
                <Text className="text-sm font-bold text-red-500">
                  {progressPercentage}%
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Service Notes List */}
        <View className="space-y-6">
          {serviceNotes.map((task) => (
            <TouchableOpacity
              key={task.id}
              className={`rounded-2xl p-5 shadow-sm mb-4 ${
                task.status === "Concluído"
                  ? "bg-green-50 border border-green-200"
                  : !canAccessNote(task.id)
                  ? "bg-gray-100 border border-gray-300 opacity-60"
                  : "bg-white"
              }`}
              onPress={() => handleNotePress(task.id)}
            >
              <View className="flex-row items-start">
                <View
                  className={`w-6 h-6 rounded-full border-2 mr-4 mt-1 items-center justify-center ${
                    task.status === "Concluído"
                      ? "bg-green-500 border-green-500"
                      : task.status === "Em Andamento"
                      ? "bg-blue-500 border-blue-500"
                      : "border-gray-300"
                  }`}
                >
                  {task.status === "Concluído" && (
                    <Ionicons name="checkmark" size={14} color="white" />
                  )}
                  {task.status === "Em Andamento" && (
                    <Ionicons name="play" size={14} color="white" />
                  )}
                  {task.status === "Aberto" && canAccessNote(task.id) && (
                    <Ionicons name="time" size={14} color="#9CA3AF" />
                  )}
                  {task.status === "Aberto" && !canAccessNote(task.id) && (
                    <Ionicons name="lock-closed" size={14} color="#9CA3AF" />
                  )}
                </View>
                <View className="flex-1">
                  <View className="flex-row items-start justify-between mb-2">
                    <Text
                      className={`text-base font-semibold flex-1 ${
                        task.status === "Concluído"
                          ? "text-green-800"
                          : "text-gray-900"
                      }`}
                    >
                      {task.title}
                    </Text>
                    <Text
                      className={`text-xs ml-2 ${
                        task.status === "Concluído"
                          ? "text-green-600"
                          : "text-gray-500"
                      }`}
                    >
                      #{task.number}
                    </Text>
                  </View>
                  <Text
                    className={`text-sm mb-2 leading-5 ${
                      task.status === "Concluído"
                        ? "text-green-700"
                        : "text-gray-600"
                    }`}
                  >
                    {task.description}
                  </Text>
                  <Text
                    className={`text-xs mb-3 ${
                      task.status === "Concluído"
                        ? "text-green-600"
                        : "text-gray-500"
                    }`}
                  >
                    Cliente: {task.clientName}
                  </Text>
                  <View className="flex-row items-center mb-3">
                    <Ionicons
                      name="location"
                      size={14}
                      color={
                        task.status === "Concluído" ? "#059669" : "#6B7280"
                      }
                    />
                    <Text
                      className={`text-xs ml-2 flex-1 ${
                        task.status === "Concluído"
                          ? "text-green-600"
                          : "text-gray-500"
                      }`}
                      numberOfLines={1}
                    >
                      {task.address}
                    </Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Expand Button */}
        <TouchableOpacity className="items-center py-6">
          <View className="w-10 h-10 bg-gray-200 rounded-full items-center justify-center">
            <Ionicons name="chevron-up" size={18} color="#6B7280" />
          </View>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}
