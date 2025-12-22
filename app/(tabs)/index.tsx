import { Ionicons } from "@expo/vector-icons"
import { useRouter } from "expo-router"
import React, { useEffect, useState } from "react"
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useAuth } from "../../contexts/AuthContext"
import { useBdi } from "../../contexts/BdiContext"
import { canAccessNextByPreviousStatus, isOrderFinalizedStatus } from "../../utils/order-status"

// Interface para mapear dados da API para o formato da UI
interface ServiceNote {
  id: string;
  number: string;
  seq: number;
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

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const {
    orders,
    isLoading,
    error,
    loadBdiOrders,
    loadServiceBasketToday,
    refreshBdiOrders,
    clearError,
  } = useBdi();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [refreshing, setRefreshing] = useState(false);
  const insets = useSafeAreaInsets();

  // Carregar service basket após início de turno
  useEffect(() => {
    if (user && orders.length === 0) {
      // Carregar service basket do dia atual
      loadServiceBasketToday();
    }
  }, [user]);

  // Função para mapear dados da API para o formato da UI
  const mapOrderToServiceNote = (order: any): ServiceNote => {
    return {
      id: order.id,
      number: order.number,
      seq: order.seq,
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

  // Sort orders by seq field and map to serviceNotes
  const serviceNotes: ServiceNote[] = orders
    .slice() // Create a copy to avoid mutating the original array
    .sort((a, b) => a.seq - b.seq) // Sort by seq in ascending order
    .map(mapOrderToServiceNote);

  // Função para refresh
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshBdiOrders(selectedDate);
    } finally {
      setRefreshing(false);
    }
  };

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

  // Handle date selection
  const handleDateSelect = async (date: Date) => {
    setSelectedDate(date);
    await loadBdiOrders(date);
  };

  const pendingTasks = serviceNotes.filter((task) => task.status === "Aberto");
  const completedTasks = serviceNotes.filter(
    (task) =>
      isOrderFinalizedStatus(task.status)
  );
  const progressPercentage =
    serviceNotes.length > 0
      ? Math.round((completedTasks.length / serviceNotes.length) * 100)
      : 0;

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

    // Verifica se a nota anterior foi concluída ou não inspecionada
    const previousNote = serviceNotes[noteIndex - 1];
    const allowed = canAccessNextByPreviousStatus(previousNote.status);

    return allowed;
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

  return (
    <View className="flex-1 bg-gray-50" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="pt-10 pb-6 bg-white">
        <View className="flex-row items-center justify-between mb-6 px-6">
          <View className="flex-1">
            <Text className="text-sm text-gray-500 mb-1">Aria</Text>
            <Text className="text-2xl font-bold text-gray-900 mb-2">
              Olá 👋 {user?.name.split(" ")[0]}
            </Text>
            <Text className="text-gray-600">Bem-vindo de volta!</Text>
          </View>
          {/* Temporariamente comentado - notificações em desenvolvimento
          <TouchableOpacity
            onPress={() => router.push("/notifications")}
            className="w-10 h-10 bg-gray-200 rounded-full items-center justify-center relative"
          >
            <Ionicons name="notifications" size={20} color="#374151" />
            <View className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full" />
          </TouchableOpacity>
          */}
        </View>

        {/* Calendar */}
        <View className="flex-row gap-2 px-6">
          {Array.from({ length: 7 }, (_, i) => {
            const date = new Date(today);
            date.setDate(today.getDate() - (6 - i)); // 6 dias anteriores + hoje
            const isSelected =
              date.toDateString() === selectedDate.toDateString();

            return (
              <TouchableOpacity
                key={i}
                className={`flex-1 items-center py-4 px-2 rounded-xl ${
                  isSelected ? "bg-blue-500" : "bg-gray-100"
                }`}
                onPress={() => handleDateSelect(date)}
              >
                <Text
                  className={`text-xs font-medium mb-1 ${
                    isSelected ? "text-white" : "text-gray-600"
                  }`}
                >
                  {dayNames[date.getDay()]}
                </Text>
                <Text
                  className={`text-lg font-bold mb-2 ${
                    isSelected ? "text-white" : "text-gray-900"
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

      <ScrollView
        className="flex-1 px-6 pt-6"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={["#3B82F6"]}
            tintColor="#3B82F6"
          />
        }
      >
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
            {serviceNotes.length > 0 && (
              <View className="items-center ml-4">
                <View className="w-14 h-14 rounded-full border-4 border-red-200 items-center justify-center">
                  <Text className="text-sm font-bold text-red-500">
                    {progressPercentage}%
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Loading State */}
        {isLoading && orders.length === 0 && (
          <View className="bg-white rounded-2xl p-6 mb-8 shadow-sm">
            <View className="flex-row items-center justify-center">
              <ActivityIndicator size="large" color="#3B82F6" />
              <Text className="text-gray-600 ml-3">Carregando BDI...</Text>
            </View>
          </View>
        )}

        {/* Error State */}
        {error && (
          <View className="bg-red-50 border border-red-200 rounded-2xl p-6 mb-8">
            <View className="flex-row items-center">
              <Ionicons name="alert-circle" size={20} color="#DC2626" />
              <Text className="text-red-800 ml-3 flex-1">{error}</Text>
              <View className="flex-row space-x-2">
                <TouchableOpacity
                  onPress={clearError}
                  className="bg-gray-100 px-3 py-2 rounded-lg"
                >
                  <Ionicons name="close" size={16} color="#6B7280" />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => loadBdiOrders(selectedDate)}
                  className="bg-red-100 px-4 py-2 rounded-lg"
                >
                  <Text className="text-red-800 font-medium">
                    Tentar novamente
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Service Notes List */}
        {!isLoading && !error && (
          <View className="space-y-6">
            {serviceNotes.map((task) => (
              <TouchableOpacity
                key={task.id}
                className={`rounded-2xl p-5 shadow-sm mb-4 ${
                  isOrderFinalizedStatus(task.status) && task.status !== "Não Inspecionado (Pendente Sync)" && task.status !== "Não Inspecionado"
                    ? "bg-green-50 border border-green-200"
                    : task.status === "Não Inspecionado" ||
                      task.status === "Não Inspecionado (Pendente Sync)"
                    ? "bg-orange-50 border border-orange-200"
                    : !canAccessNote(task.id)
                    ? "bg-gray-100 border border-gray-300 opacity-60"
                    : "bg-white"
                }`}
                onPress={() => handleNotePress(task.id)}
              >
                <View className="flex-row items-start">
                  <View
                    className={`w-6 h-6 rounded-full border-2 mr-4 mt-1 items-center justify-center ${
                      task.status === "Concluído" ||
                      task.status === "Finalizado" ||
                      task.status === "Finalizado (Pendente Sync)"
                        ? "bg-green-500 border-green-500"
                        : task.status === "Não Inspecionado" ||
                          task.status === "Não Inspecionado (Pendente Sync)"
                        ? "bg-orange-500 border-orange-500"
                        : task.status === "Em Andamento"
                        ? "bg-blue-500 border-blue-500"
                        : "border-gray-300"
                    }`}
                  >
                    {(task.status === "Concluído" ||
                      task.status === "Finalizado" ||
                      task.status === "Finalizado (Pendente Sync)") && (
                      <Ionicons name="checkmark" size={14} color="white" />
                    )}
                    {(task.status === "Não Inspecionado" ||
                      task.status === "Não Inspecionado (Pendente Sync)") && (
                      <Ionicons name="close" size={14} color="white" />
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
                          task.status === "Concluído" ||
                          task.status === "Finalizado" ||
                          task.status === "Finalizado (Pendente Sync)"
                            ? "text-green-800"
                            : task.status === "Não Inspecionado" ||
                              task.status === "Não Inspecionado (Pendente Sync)"
                            ? "text-orange-800"
                            : "text-gray-900"
                        }`}
                      >
                        {task.title}
                      </Text>
                      <Text
                        className={`text-xs ml-2 ${
                          task.status === "Concluído" ||
                          task.status === "Finalizado" ||
                          task.status === "Finalizado (Pendente Sync)"
                            ? "text-green-600"
                            : task.status === "Não Inspecionado" ||
                              task.status === "Não Inspecionado (Pendente Sync)"
                            ? "text-orange-600"
                            : "text-gray-500"
                        }`}
                      >
                        #{task.number}
                      </Text>
                    </View>
                    <Text
                      className={`text-sm mb-2 leading-5 ${
                        task.status === "Concluído" ||
                        task.status === "Finalizado" ||
                        task.status === "Finalizado (Pendente Sync)"
                          ? "text-green-700"
                          : task.status === "Não Inspecionado" ||
                            task.status === "Não Inspecionado (Pendente Sync)"
                          ? "text-orange-700"
                          : "text-gray-600"
                      }`}
                    >
                      {task.description}
                    </Text>
                    <Text
                      className={`text-xs mb-3 ${
                        task.status === "Concluído" ||
                        task.status === "Finalizado" ||
                        task.status === "Finalizado (Pendente Sync)"
                          ? "text-green-600"
                          : task.status === "Não Inspecionado" ||
                            task.status === "Não Inspecionado (Pendente Sync)"
                          ? "text-orange-600"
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
                          task.status === "Concluído" ||
                          task.status === "Finalizado" ||
                          task.status === "Finalizado (Pendente Sync)"
                            ? "#059669"
                            : task.status === "Não Inspecionado" ||
                              task.status === "Não Inspecionado (Pendente Sync)"
                            ? "#EA580C"
                            : "#6B7280"
                        }
                      />
                      <Text
                        className={`text-xs ml-2 flex-1 ${
                          task.status === "Concluído" ||
                          task.status === "Finalizado" ||
                          task.status === "Finalizado (Pendente Sync)"
                            ? "text-green-600"
                            : task.status === "Não Inspecionado" ||
                              task.status === "Não Inspecionado (Pendente Sync)"
                            ? "text-orange-600"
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
        )}

        {/* Empty State */}
        {!isLoading && !error && serviceNotes.length === 0 && (
          <View className="bg-white rounded-2xl p-6 mb-8 shadow-sm">
            <View className="items-center">
              <Ionicons name="clipboard-outline" size={48} color="#9CA3AF" />
              <Text className="text-gray-600 text-center mt-4">
                Nenhuma nota de serviço para este dia
              </Text>
              <TouchableOpacity
                onPress={() => loadBdiOrders(selectedDate)}
                className="bg-blue-500 px-6 py-3 rounded-lg mt-4"
              >
                <Text className="text-white font-medium">Tentar novamente</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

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
