import { useAuth } from "@/contexts/AuthContext";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  FlatList,
  RefreshControl,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBdi } from "../contexts/BdiContext";

// Dados de notificações mockadas
const notifications = [
  {
    id: "1",
    title: "Nova nota de serviço disponível",
    message: "Nota #1402429533 - VERIFICAÇÃO SMLC foi atribuída a você",
    type: "assignment",
    priority: "high",
    timestamp: "2025-01-27T10:30:00Z",
    read: false,
    noteId: "c8c40a96-a875-483d-9215-415f0e71e3eb",
  },
  {
    id: "2",
    title: "Lembrete de execução",
    message: "Nota #1404507294 - RELIGA está pendente há 2 horas",
    type: "reminder",
    priority: "medium",
    timestamp: "2025-01-27T09:15:00Z",
    read: false,
    noteId: "1b418355-2c17-47be-a125-bcdc22c6755e",
  },
  {
    id: "3",
    title: "Nota concluída com sucesso",
    message: "Parabéns! Você finalizou a nota #1402429533 em 45 minutos",
    type: "success",
    priority: "low",
    timestamp: "2025-01-27T08:45:00Z",
    read: true,
    noteId: "c8c40a96-a875-483d-9215-415f0e71e3eb",
  },
  {
    id: "4",
    title: "Atualização do sistema",
    message: "Nova versão do app disponível com melhorias de performance",
    type: "system",
    priority: "low",
    timestamp: "2025-01-26T16:20:00Z",
    read: true,
    noteId: null,
  },
  {
    id: "5",
    title: "Nova nota de serviço disponível",
    message: "Nota #1400782929 - OUVIDORIA foi atribuída a você",
    type: "assignment",
    priority: "high",
    timestamp: "2025-01-26T14:10:00Z",
    read: true,
    noteId: "ff0871a5-a897-4d70-b799-fa64d739cb48",
  },
];

type NotificationType = "assignment" | "reminder" | "success" | "system";
type PriorityType = "high" | "medium" | "low";

interface Notification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  priority: PriorityType;
  timestamp: string;
  read: boolean;
  noteId: string | null;
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { orders } = useBdi();
  const insets = useSafeAreaInsets();
  const [notificationsList, setNotificationsList] =
    useState<Notification[]>(notifications);
  const [refreshing, setRefreshing] = useState(false);

  const getNotificationIcon = (
    type: NotificationType,
    priority: PriorityType
  ) => {
    switch (type) {
      case "assignment":
        return "document-text";
      case "reminder":
        return "time";
      case "success":
        return "checkmark-circle";
      case "system":
        return "settings";
      default:
        return "notifications";
    }
  };

  const getNotificationColor = (
    type: NotificationType,
    priority: PriorityType
  ) => {
    if (priority === "high") return "#DC2626"; // red-600
    if (priority === "medium") return "#D97706"; // amber-600
    return "#059669"; // green-600
  };

  const getPriorityColor = (priority: PriorityType) => {
    switch (priority) {
      case "high":
        return "bg-red-100 border-red-200";
      case "medium":
        return "bg-amber-100 border-amber-200";
      case "low":
        return "bg-green-100 border-green-200";
      default:
        return "bg-gray-100 border-gray-200";
    }
  };

  const getPriorityText = (priority: PriorityType) => {
    switch (priority) {
      case "high":
        return "Alta";
      case "medium":
        return "Média";
      case "low":
        return "Baixa";
      default:
        return "Normal";
    }
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = Math.floor(
      (now.getTime() - date.getTime()) / (1000 * 60 * 60)
    );

    if (diffInHours < 1) {
      const diffInMinutes = Math.floor(
        (now.getTime() - date.getTime()) / (1000 * 60)
      );
      return `${diffInMinutes}m atrás`;
    } else if (diffInHours < 24) {
      return `${diffInHours}h atrás`;
    } else {
      const diffInDays = Math.floor(diffInHours / 24);
      return `${diffInDays}d atrás`;
    }
  };

  const markAsRead = (notificationId: string) => {
    setNotificationsList((prev) =>
      prev.map((notification) =>
        notification.id === notificationId
          ? { ...notification, read: true }
          : notification
      )
    );
  };

  const markAllAsRead = () => {
    setNotificationsList((prev) =>
      prev.map((notification) => ({ ...notification, read: true }))
    );
  };

  const isNoteFinalized = (noteId: string) => {
    const order = orders.find((order) => order.id === noteId);
    return (
      order?.status.name === "Concluído" ||
      order?.status.name === "Finalizado" ||
      order?.status.name === "Não Inspecionado"
    );
  };

  const handleNotificationPress = (notification: Notification) => {
    markAsRead(notification.id);

    if (notification.noteId) {
      // Não permitir abrir notas já finalizadas
      if (isNoteFinalized(notification.noteId)) {
        Alert.alert(
          "Nota Finalizada",
          "Esta nota já foi finalizada e não pode mais ser editada.",
          [{ text: "OK" }]
        );
        return;
      }

      router.push(`/note-detail/${notification.noteId}`);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    // Simular carregamento
    setTimeout(() => {
      setRefreshing(false);
    }, 1000);
  };

  const unreadCount = notificationsList.filter((n) => !n.read).length;

  const renderNotification = ({ item }: { item: Notification }) => (
    <TouchableOpacity
      onPress={() => handleNotificationPress(item)}
      className={`p-4 border-b border-gray-100 ${
        item.read ? "bg-white" : "bg-blue-50"
      }`}
    >
      <View className="flex-row items-start">
        <View
          className={`w-10 h-10 rounded-full items-center justify-center mr-3 ${
            item.read ? "bg-gray-100" : "bg-blue-100"
          }`}
        >
          <Ionicons
            name={getNotificationIcon(item.type, item.priority)}
            size={20}
            color={getNotificationColor(item.type, item.priority)}
          />
        </View>

        <View className="flex-1">
          <View className="flex-row items-center justify-between mb-1">
            <Text
              className={`text-base font-semibold ${
                item.read ? "text-gray-900" : "text-blue-900"
              }`}
            >
              {item.title}
            </Text>
            {!item.read && (
              <View className="w-2 h-2 bg-blue-500 rounded-full" />
            )}
          </View>

          <Text
            className={`text-sm mb-2 ${
              item.read ? "text-gray-600" : "text-blue-700"
            }`}
          >
            {item.message}
          </Text>

          <View className="flex-row items-center justify-between">
            <Text className="text-xs text-gray-500">
              {formatTimestamp(item.timestamp)}
            </Text>
            <View
              className={`px-2 py-1 rounded-full border ${getPriorityColor(
                item.priority
              )}`}
            >
              <Text
                className={`text-xs font-medium ${
                  item.priority === "high"
                    ? "text-red-700"
                    : item.priority === "medium"
                    ? "text-amber-700"
                    : "text-green-700"
                }`}
              >
                {getPriorityText(item.priority)}
              </Text>
            </View>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );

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
        <View className="flex-1 items-center">
          <Text className="text-lg font-semibold text-gray-900">
            Notificações
          </Text>
          <Text className="text-xs text-gray-600">{user?.name}</Text>
        </View>
        <TouchableOpacity
          onPress={markAllAsRead}
          className="w-10 h-10 bg-blue-100 rounded-full items-center justify-center"
        >
          <Ionicons name="checkmark" size={20} color="#2563EB" />
        </TouchableOpacity>
      </View>

      {/* Stats */}
      <View className="bg-white mx-6 mt-6 rounded-2xl p-4 shadow-sm">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center">
            <View className="w-3 h-3 bg-blue-500 rounded-full mr-2" />
            <Text className="text-sm font-medium text-gray-700">
              {unreadCount} não lidas
            </Text>
          </View>
          <View className="flex-row items-center">
            <View className="w-3 h-3 bg-gray-400 rounded-full mr-2" />
            <Text className="text-sm font-medium text-gray-700">
              {notificationsList.length - unreadCount} lidas
            </Text>
          </View>
        </View>
      </View>

      {/* Notifications List */}
      <View className="flex-1 mt-6">
        {notificationsList.length > 0 ? (
          <FlatList
            data={notificationsList}
            renderItem={renderNotification}
            keyExtractor={(item) => item.id}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            showsVerticalScrollIndicator={false}
          />
        ) : (
          <View className="flex-1 items-center justify-center px-6">
            <Ionicons name="notifications-off" size={64} color="#9CA3AF" />
            <Text className="text-lg font-medium text-gray-500 mt-4">
              Nenhuma notificação
            </Text>
            <Text className="text-sm text-gray-400 text-center mt-2">
              Você está em dia! Novas notificações aparecerão aqui.
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}
