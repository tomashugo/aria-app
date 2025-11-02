import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../contexts/AuthContext";
import { storageService } from "../../services/storage-service";

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const [vehiclePlate, setVehiclePlate] = useState<string | null>(null);

  useEffect(() => {
    loadVehiclePlate();
  }, []);

  async function loadVehiclePlate() {
    try {
      const shiftData = await storageService.getShiftData();
      if (shiftData.plate) {
        setVehiclePlate(shiftData.plate);
      }
    } catch (error) {
      // Silently fail if there's no shift data
    }
  }

  const handleLogout = () => {
    Alert.alert(
      "Confirmar Logout",
      "Tem certeza que deseja sair?",
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Sair",
          style: "destructive",
          onPress: async () => {
            await signOut();
          },
        },
      ],
      { cancelable: true }
    );
  };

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
        <Text className="text-lg font-semibold text-gray-900">Perfil</Text>
        <View className="w-10" />
      </View>

      <ScrollView className="flex-1">
        {/* User Info Card */}
        <View className="bg-white mx-6 mt-6 rounded-2xl p-6 shadow-sm">
          <View className="items-center mb-6">
            <View className="w-24 h-24 bg-blue-500 rounded-full items-center justify-center mb-4">
              <Text className="text-white text-3xl font-bold">
                {user?.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .toUpperCase() || "U"}
              </Text>
            </View>
            <Text className="text-xl font-bold text-gray-900 mb-1">
              {user?.name}
            </Text>
            <Text className="text-sm text-gray-600">{user?.email}</Text>
          </View>

          {/* User Details */}
          <View className="border-t border-gray-200 pt-4">
            <View className="flex-row items-center mb-4">
              <View className="w-10 h-10 bg-blue-100 rounded-full items-center justify-center">
                <Ionicons name="person" size={20} color="#3B82F6" />
              </View>
              <View className="ml-3 flex-1">
                <Text className="text-xs text-gray-500 mb-1">Nome</Text>
                <Text className="text-base text-gray-900 font-medium">
                  {user?.name}
                </Text>
              </View>
            </View>

            <View className="flex-row items-center mb-4">
              <View className="w-10 h-10 bg-blue-100 rounded-full items-center justify-center">
                <Ionicons name="mail" size={20} color="#3B82F6" />
              </View>
              <View className="ml-3 flex-1">
                <Text className="text-xs text-gray-500 mb-1">Email</Text>
                <Text className="text-base text-gray-900 font-medium">
                  {user?.email}
                </Text>
              </View>
            </View>

            <View className="flex-row items-center">
              <View className="w-10 h-10 bg-green-100 rounded-full items-center justify-center">
                <Ionicons name="checkmark-circle" size={20} color="#10B981" />
              </View>
              <View className="ml-3 flex-1">
                <Text className="text-xs text-gray-500 mb-1">Status</Text>
                <Text className="text-base text-green-600 font-medium">
                  Ativo
                </Text>
              </View>
            </View>

            {vehiclePlate && (
              <View className="flex-row items-center mt-4">
                <View className="w-10 h-10 bg-blue-100 rounded-full items-center justify-center">
                  <Ionicons name="car-outline" size={20} color="#3B82F6" />
                </View>
                <View className="ml-3 flex-1">
                  <Text className="text-xs text-gray-500 mb-1">Veículo</Text>
                  <Text className="text-base text-gray-900 font-medium">
                    {vehiclePlate}
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Settings Card */}
        <View className="bg-white mx-6 mt-6 rounded-2xl shadow-sm overflow-hidden">
          <Text className="text-sm font-semibold text-gray-900 px-6 pt-4 pb-3">
            Configurações
          </Text>

          {/* Temporariamente comentado - notificações em desenvolvimento
          <TouchableOpacity
            onPress={() => router.push("/notifications")}
            className="flex-row items-center px-6 py-4 border-t border-gray-100"
          >
            <Ionicons name="notifications-outline" size={24} color="#6B7280" />
            <Text className="flex-1 ml-3 text-base text-gray-900">
              Notificações
            </Text>
            <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>
          */}

          <TouchableOpacity className="flex-row items-center px-6 py-4 border-t border-gray-100">
            <Ionicons name="shield-outline" size={24} color="#6B7280" />
            <Text className="flex-1 ml-3 text-base text-gray-900">
              Privacidade
            </Text>
            <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>

          <TouchableOpacity className="flex-row items-center px-6 py-4 border-t border-gray-100">
            <Ionicons name="help-circle-outline" size={24} color="#6B7280" />
            <Text className="flex-1 ml-3 text-base text-gray-900">Ajuda</Text>
            <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        {/* Logout Button */}
        <View className="mx-6 my-6">
          <TouchableOpacity
            onPress={handleLogout}
            className="bg-red-500 rounded-xl py-4 items-center flex-row justify-center"
          >
            <Ionicons name="log-out-outline" size={24} color="white" />
            <Text className="text-white font-semibold text-base ml-2">
              Sair da Conta
            </Text>
          </TouchableOpacity>
        </View>

        {/* App Version */}
        <View className="items-center pb-8">
          <Text className="text-xs text-gray-400">Aria - Versão 1.1.1</Text>
        </View>
      </ScrollView>
    </View>
  );
}
