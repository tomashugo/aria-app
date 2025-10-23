import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Image, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Dados mockados das notas de serviço
const serviceNotes = [
  {
    id: 1,
    title: "Instalação de tomadas na sala",
    address: "Rua das Flores, 123 - Centro",
    time: "09:00",
    status: "pending",
    priority: "high",
    description: "Instalar 3 tomadas na parede da sala de estar",
  },
  {
    id: 2,
    title: "Manutenção do quadro elétrico",
    address: "Av. Principal, 456 - Bairro Novo",
    time: "14:00",
    status: "pending",
    priority: "medium",
    description: "Verificar e ajustar disjuntores do quadro principal",
  },
  {
    id: 3,
    title: "Troca de lâmpadas LED",
    address: "Rua da Luz, 789 - Jardim",
    time: "16:30",
    status: "completed",
    priority: "low",
    description: "Substituir 5 lâmpadas fluorescentes por LED",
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

  const pendingTasks = serviceNotes.filter((task) => task.status === "pending");
  const completedTasks = serviceNotes.filter(
    (task) => task.status === "completed"
  );
  const progressPercentage = Math.round(
    (completedTasks.length / serviceNotes.length) * 100
  );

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

  return (
    <View className="flex-1 bg-gray-50" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="pt-12 pb-6 bg-white">
        <View className="flex-row items-center justify-between mb-6">
          <View className="pl-6">
            <Text className="text-2xl font-bold text-gray-900 mb-2">
              Olá 👋 Eletricista
            </Text>
            <Text className="text-gray-600">Bem-vindo de volta!</Text>
          </View>
          <View className="flex-row items-center space-x-2 -mr-2">
            <TouchableOpacity className="w-10 h-10 bg-gray-200 rounded-full items-center justify-center relative">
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
              className="bg-white rounded-2xl p-5 shadow-sm mb-4"
              onPress={() => router.push(`/note-detail/${task.id}`)}
            >
              <View className="flex-row items-start">
                <View
                  className={`w-6 h-6 rounded-full border-2 mr-4 mt-1 items-center justify-center ${
                    task.status === "completed"
                      ? "bg-green-500 border-green-500"
                      : "border-gray-300"
                  }`}
                >
                  {task.status === "completed" && (
                    <Ionicons name="checkmark" size={14} color="white" />
                  )}
                </View>
                <View className="flex-1">
                  <Text className="text-base font-semibold text-gray-900 mb-2">
                    {task.title}
                  </Text>
                  <Text className="text-sm text-gray-600 mb-3 leading-5">
                    {task.description}
                  </Text>
                  <View className="flex-row items-center justify-between mb-3">
                    <View className="flex-row items-center flex-1">
                      <Ionicons name="location" size={14} color="#6B7280" />
                      <Text className="text-xs text-gray-500 ml-2 flex-1">
                        {task.address}
                      </Text>
                    </View>
                    <View className="flex-row items-center ml-4">
                      <Ionicons name="time" size={14} color="#6B7280" />
                      <Text className="text-xs text-gray-500 ml-2">
                        {task.time}
                      </Text>
                    </View>
                  </View>
                  <View className="flex-row items-center">
                    <View
                      className={`w-2 h-2 rounded-full mr-2 ${getPriorityColor(
                        task.priority
                      )}`}
                    />
                    <Text className="text-xs text-gray-500 capitalize">
                      {task.priority}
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
