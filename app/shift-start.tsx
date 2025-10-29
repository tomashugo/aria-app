import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBdi } from "../contexts/BdiContext";
import { storageService } from "../services/storage-service";

export default function ShiftStartScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { loadServiceBasketToday } = useBdi();
  const [plate, setPlate] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  // Format Brazilian vehicle plate (supports both old ABC-1234 and new Mercosul ABC1D23)
  const formatPlate = (value: string) => {
    // Remove all non-alphanumeric characters
    const cleaned = value.toUpperCase().replace(/[^A-Z0-9]/g, "");

    // Old format: ABC1234 -> ABC-1234
    if (cleaned.length <= 7) {
      if (cleaned.length <= 3) {
        return cleaned;
      } else {
        return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`;
      }
    }

    // New Mercosul format: ABC1D23 -> ABC-1D23
    return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`;
  };

  const handlePlateChange = (text: string) => {
    setError("");
    const formatted = formatPlate(text);
    setPlate(formatted);
  };

  const validatePlate = (plate: string): boolean => {
    const cleaned = plate.replace(/[^A-Z0-9]/g, "");

    // Old format: ABC-1234 (7 characters)
    if (cleaned.length === 7) {
      const regex = /^[A-Z]{3}[0-9]{4}$/;
      return regex.test(cleaned);
    }

    // New Mercosul format: ABC-1D23 (7 characters, with letter in 5th position)
    if (cleaned.length === 7) {
      const regex = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/;
      return regex.test(cleaned);
    }

    return false;
  };

  const handleStartShift = async () => {
    // Validate plate
    if (!plate.trim()) {
      setError("Por favor, informe a placa do veículo");
      return;
    }

    if (!validatePlate(plate)) {
      setError("Placa inválida. Use o formato ABC-1234 ou ABC-1D23");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      // Load service basket with car plate
      await loadServiceBasketToday(plate);

      // Get the orders from AsyncStorage to check if basket was loaded
      const AsyncStorage =
        require("@react-native-async-storage/async-storage").default;
      const storedData = await AsyncStorage.getItem("@aria:bdi_orders");

      if (!storedData) {
        // No service basket found for this plate
        setError(
          "Nenhuma cesta de serviço encontrada para esta placa. Tente outra placa."
        );
        setPlate(""); // Clear the plate field
        setIsLoading(false);
        return;
      }

      // Parse the stored data and check if orders exist
      const parsedData = JSON.parse(storedData);
      const orders = parsedData.orders || parsedData; // Handle both old and new format

      if (!orders || orders.length === 0) {
        // No service basket found for this plate
        setError(
          "Nenhuma cesta de serviço encontrada para esta placa. Tente outra placa."
        );
        setPlate(""); // Clear the plate field
        setIsLoading(false);
        return;
      }

      // Save shift data
      const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
      await storageService.saveShiftData(plate, today);

      // Navigate to main screen
      router.replace("/(tabs)");
    } catch (err) {
      setError(
        "Nenhuma cesta de serviço encontrada para esta placa. Tente outra placa."
      );
      setPlate(""); // Clear the plate field
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1 bg-white"
      style={{ paddingTop: insets.top }}
    >
      <View className="flex-1 px-6">
        {/* Header */}
        <View className="pt-12 pb-8 items-center">
          <View className="w-20 h-20 bg-blue-500 rounded-full items-center justify-center mb-4">
            <Ionicons name="car" size={40} color="white" />
          </View>
          <Text className="text-3xl font-bold text-gray-900 text-center mb-2">
            Início de Turno
          </Text>
          <Text className="text-gray-600 text-center text-base">
            Informe a placa do veículo para começar
          </Text>
        </View>

        {/* Form */}
        <View className="flex-1">
          <View className="bg-gray-50 rounded-2xl p-6 mb-6">
            <Text className="text-sm font-medium text-gray-700 mb-3">
              Placa do Veículo
            </Text>
            <View className="flex-row items-center bg-white rounded-xl border-2 border-gray-200 p-4">
              <Ionicons name="car-outline" size={24} color="#9CA3AF" />
              <TextInput
                className="flex-1 ml-3 text-lg font-semibold text-gray-900"
                placeholder="ABC-1234"
                placeholderTextColor="#9CA3AF"
                value={plate}
                onChangeText={handlePlateChange}
                maxLength={8}
                autoCapitalize="characters"
                autoFocus
                editable={!isLoading}
              />
            </View>
            <Text className="text-xs text-gray-500 mt-2">
              Formato: ABC-1234 ou ABC-1D23
            </Text>

            {error ? (
              <View className="flex-row items-center mt-4 bg-red-50 border border-red-200 rounded-xl p-3">
                <Ionicons name="alert-circle" size={20} color="#DC2626" />
                <Text className="text-red-800 ml-2 flex-1 text-sm">
                  {error}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Start Button */}
          <TouchableOpacity
            className={`bg-blue-500 rounded-xl p-5 items-center ${
              isLoading ? "opacity-50" : ""
            }`}
            onPress={handleStartShift}
            disabled={isLoading}
          >
            {isLoading ? (
              <View className="flex-row items-center">
                <ActivityIndicator size="small" color="white" />
                <Text className="text-white font-semibold text-lg ml-3">
                  Iniciando...
                </Text>
              </View>
            ) : (
              <View className="flex-row items-center">
                <Ionicons name="checkmark-circle" size={24} color="white" />
                <Text className="text-white font-semibold text-lg ml-2">
                  Iniciar Turno
                </Text>
              </View>
            )}
          </TouchableOpacity>

          {/* Info Card */}
          <View className="mt-6 bg-blue-50 border border-blue-200 rounded-xl p-4">
            <View className="flex-row items-start">
              <Ionicons name="information-circle" size={20} color="#3B82F6" />
              <View className="ml-3 flex-1">
                <Text className="text-blue-800 font-medium text-sm mb-1">
                  Importante
                </Text>
                <Text className="text-blue-700 text-xs leading-5">
                  O turno só será iniciado após o carregamento da cesta de
                  serviços do dia.
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
