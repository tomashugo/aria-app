import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ChecklistModal from "../components/ChecklistModal";
import { useAuth } from "../contexts/AuthContext";
import { bdiService } from "../services/bdi-service";
import {
  ChecklistTemplate,
  checklistService,
} from "../services/checklist-service";
import { storageService } from "../services/storage-service";

const BDI_STORAGE_KEY = "@aria:bdi_orders";

export default function ShiftStartScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  
  // Form state
  const [plate, setPlate] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  // Checklist state
  const [showChecklist, setShowChecklist] = useState(false);
  const [currentChecklist, setCurrentChecklist] = useState<ChecklistTemplate | null>(null);
  const [pendingChecklists, setPendingChecklists] = useState<ChecklistTemplate[]>([]);
  const [serviceBasketId, setServiceBasketId] = useState<string | null>(null);

  // Format Brazilian vehicle plate
  const formatPlate = (value: string) => {
    const cleaned = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (cleaned.length <= 7) {
      if (cleaned.length <= 3) {
        return cleaned;
      } else {
        return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`;
      }
    }
    return `${cleaned.slice(0, 3)}-${cleaned.slice(3)}`;
  };

  const handlePlateChange = (text: string) => {
    setError("");
    setPlate(formatPlate(text));
  };

  const validatePlate = (plate: string): boolean => {
    const cleaned = plate.replace(/[^A-Z0-9]/g, "");
    if (cleaned.length === 7) {
      // Old format: ABC-1234
      if (/^[A-Z]{3}[0-9]{4}$/.test(cleaned)) return true;
      // New Mercosul format: ABC-1D23
      if (/^[A-Z]{3}[0-9][A-Z][0-9]{2}$/.test(cleaned)) return true;
    }
    return false;
  };

  const handleStartShift = async () => {
    // Prevent double execution
    if (isLoading || showChecklist) {
      return;
    }

    // Validate plate
    if (!plate.trim()) {
      setError("Por favor, informe a placa do veículo");
      return;
    }

    if (!validatePlate(plate)) {
      setError("Placa inválida. Use o formato ABC-1234 ou ABC-1D23");
      return;
    }

    if (!user?.accessToken || !user?.id) {
      setError("Usuário não autenticado");
      return;
    }

    setIsLoading(true);
    setError("");

    try {
      // Load service basket DIRECTLY (not through context to avoid remounts)
      const result = await bdiService.loadServiceBasketWithId(
        user.accessToken,
        user.id,
        plate
      );

      if (!result.orders || result.orders.length === 0) {
        setError("Nenhuma cesta de serviço encontrada para esta placa. Tente outra placa.");
        setPlate("");
        setIsLoading(false);
        return;
      }

      // Save to AsyncStorage (for later use by context)
      const formatDate = (d: Date) => {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
      };
      
      await AsyncStorage.setItem(BDI_STORAGE_KEY, JSON.stringify({
        orders: result.orders,
        plannedDate: formatDate(new Date()),
        serviceBasketId: result.serviceBasketId,
      }));

      // Store serviceBasketId locally
      setServiceBasketId(result.serviceBasketId);

      // Check for SHIFT_START checklists
      try {
        const checklists = await checklistService.listTemplates(
          user.accessToken,
          "SHIFT_START"
        );

        // Filter required checklists first, then optional ones
        const requiredChecklists = checklists.filter((c) => c.isRequired);
        const optionalChecklists = checklists.filter((c) => !c.isRequired);
        const allChecklists = [...requiredChecklists, ...optionalChecklists];

        if (allChecklists.length > 0) {
          // Set checklist state
          setPendingChecklists(allChecklists.slice(1));
          setCurrentChecklist(allChecklists[0]);
          setIsLoading(false);
          setShowChecklist(true);
          return; // Wait for checklist completion
        }
      } catch (checklistError) {
        // Continue without checklists if fetch fails
      }

      // No checklists, proceed directly
      await completeShiftStart();
    } catch (err) {
      setError("Nenhuma cesta de serviço encontrada para esta placa. Tente outra placa.");
      setPlate("");
      setIsLoading(false);
    }
  };

  const completeShiftStart = async () => {
    try {
      const today = new Date().toISOString().split("T")[0];
      await storageService.saveShiftData(plate, today);
      router.replace("/(tabs)");
    } catch (err) {
      setError("Erro ao salvar dados do turno. Tente novamente.");
      setIsLoading(false);
    }
  };

  const handleChecklistComplete = async () => {
    if (pendingChecklists.length > 0) {
      // Show next checklist
      const nextChecklist = pendingChecklists[0];
      setPendingChecklists(pendingChecklists.slice(1));
      setCurrentChecklist(nextChecklist);
      return;
    }

    // All done, proceed
    setShowChecklist(false);
    setCurrentChecklist(null);
    await completeShiftStart();
  };

  const handleChecklistCancel = () => {
    if (currentChecklist?.isRequired) {
      Alert.alert(
        "Checklist Obrigatório",
        "Este checklist é obrigatório para iniciar o turno. Por favor, preencha todos os campos.",
        [{ text: "OK" }]
      );
      return;
    }

    handleChecklistSkip();
  };

  const handleChecklistSkip = async () => {
    if (pendingChecklists.length > 0) {
      const nextChecklist = pendingChecklists[0];
      setPendingChecklists(pendingChecklists.slice(1));
      setCurrentChecklist(nextChecklist);
      return;
    }

    setShowChecklist(false);
    setCurrentChecklist(null);
    await completeShiftStart();
  };

  return (
    <View style={{ flex: 1 }}>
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
                  editable={!isLoading && !showChecklist}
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
              disabled={isLoading || showChecklist}
            >
              {isLoading ? (
                <View className="flex-row items-center">
                  <ActivityIndicator size="small" color="white" />
                  <Text className="text-white font-semibold text-lg ml-3">
                    Carregando...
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
                    serviços do dia e preenchimento dos checklists obrigatórios.
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Checklist Modal */}
      <ChecklistModal
        visible={showChecklist}
        template={currentChecklist}
        accessToken={user?.accessToken || ""}
        serviceBasketId={serviceBasketId}
        orderId={null}
        onComplete={handleChecklistComplete}
        onCancel={handleChecklistCancel}
        onSkip={currentChecklist?.isRequired ? undefined : handleChecklistSkip}
      />
    </View>
  );
}
