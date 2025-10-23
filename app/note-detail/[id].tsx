import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import * as MediaLibrary from "expo-media-library";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  AppState,
  Image,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SignatureCanvas from "react-native-signature-canvas";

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
    status: "completed",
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

interface Attachment {
  uri: string;
  type: string;
  name: string;
}

interface NoteFormData {
  whatWasDone: string;
  materialsUsed: string;
  observations: string;
  attachments: Attachment[];
  clientSignature: string;
}

export default function NoteDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [note, setNote] = useState(serviceNotes.find((n) => n.id === id));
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
  const [showSignatureModal, setShowSignatureModal] = useState(false);
  const signatureRef = useRef<any>(null);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [backgroundTime, setBackgroundTime] = useState<Date | null>(null);

  // Timer effect
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;

    if (status === "in_progress" && startTime) {
      setIsTimerRunning(true);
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
    } else {
      setIsTimerRunning(false);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [status, startTime]);

  // AppState effect para persistir timer
  useEffect(() => {
    const handleAppStateChange = (nextAppState: string) => {
      if (nextAppState === "background" && isTimerRunning && startTime) {
        // Salvar estado do timer quando app vai para background
        setBackgroundTime(new Date());
        saveTimerState();
      } else if (
        nextAppState === "active" &&
        isTimerRunning &&
        backgroundTime &&
        startTime
      ) {
        // Restaurar timer quando app volta para foreground
        const timeInBackground =
          new Date().getTime() - backgroundTime.getTime();
        const newStartTime = new Date(startTime.getTime() - timeInBackground);
        setStartTime(newStartTime);
        setBackgroundTime(null);
      }
    };

    const subscription = AppState.addEventListener(
      "change",
      handleAppStateChange
    );
    return () => subscription?.remove();
  }, [isTimerRunning, startTime, backgroundTime]);

  // Salvar estado do timer
  const saveTimerState = async () => {
    if (isTimerRunning && startTime) {
      try {
        const timerData = {
          isRunning: true,
          startTime: startTime.toISOString(),
          noteId: id,
        };
        await AsyncStorage.setItem(`timer_${id}`, JSON.stringify(timerData));
      } catch (error) {
        console.error("Erro ao salvar estado do timer:", error);
      }
    }
  };

  // Carregar estado do timer
  const loadTimerState = async () => {
    try {
      const timerData = await AsyncStorage.getItem(`timer_${id}`);
      if (timerData) {
        const parsed = JSON.parse(timerData);
        if (parsed.isRunning && parsed.noteId === id) {
          const savedStartTime = new Date(parsed.startTime);
          setStartTime(savedStartTime);
          setStatus("in_progress");
        }
      }
    } catch (error) {
      console.error("Erro ao carregar estado do timer:", error);
    }
  };

  // Cache form data e timer state
  useEffect(() => {
    const loadCachedData = async () => {
      try {
        const cacheKey = `note_${id}_form_data`;
        const cached = await AsyncStorage.getItem(cacheKey);
        if (cached) {
          setFormData(JSON.parse(cached));
        }

        // Carregar estado do timer
        await loadTimerState();
      } catch (error) {
        console.error("Erro ao carregar dados do cache:", error);
      }
    };

    loadCachedData();
  }, [id]);

  // Salvar estado do timer periodicamente
  useEffect(() => {
    if (isTimerRunning && startTime) {
      const interval = setInterval(() => {
        saveTimerState();
      }, 30000); // Salvar a cada 30 segundos

      return () => clearInterval(interval);
    }
  }, [isTimerRunning, startTime, id]);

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
    value: string | string[] | Attachment[]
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
      const newStartTime = new Date();
      setStartTime(newStartTime);
      setIsTimerRunning(true);
      // Salvar estado do timer imediatamente
      setTimeout(() => saveTimerState(), 100);
    }

    if (newStatus === "completed") {
      if (!formData.whatWasDone.trim()) {
        Alert.alert(
          "Erro",
          "É necessário preencher o campo 'O que foi realizado'"
        );
        return;
      }
      // Limpar estado do timer quando finalizar
      setIsTimerRunning(false);
      AsyncStorage.removeItem(`timer_${id}`);
    }

    setStatus(newStatus);
  };

  const handleSave = () => {
    // Aqui você salvaria os dados no backend
    Alert.alert("Sucesso", "Nota salva com sucesso!");
    router.push("/(tabs)");
  };

  // Função para solicitar permissões
  const requestPermissions = async () => {
    const { status: cameraStatus } =
      await ImagePicker.requestCameraPermissionsAsync();
    const { status: mediaStatus } =
      await MediaLibrary.requestPermissionsAsync();

    if (cameraStatus !== "granted" || mediaStatus !== "granted") {
      Alert.alert(
        "Permissões necessárias",
        "Este app precisa de acesso à câmera e galeria para adicionar fotos e vídeos."
      );
      return false;
    }
    return true;
  };

  // Função para escolher foto da galeria
  const pickImage = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      const newAttachment = {
        uri: result.assets[0].uri,
        type: result.assets[0].type || "image",
        name: result.assets[0].fileName || `attachment_${Date.now()}`,
      };

      const updatedAttachments = [...formData.attachments, newAttachment];
      await updateFormData("attachments", updatedAttachments);
    }
  };

  // Função para tirar foto
  const takePhoto = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      const newAttachment = {
        uri: result.assets[0].uri,
        type: "image",
        name: `photo_${Date.now()}.jpg`,
      };

      const updatedAttachments = [...formData.attachments, newAttachment];
      await updateFormData("attachments", updatedAttachments);
    }
  };

  // Função para mostrar opções de mídia
  const showMediaOptions = () => {
    Alert.alert("Adicionar Mídia", "Escolha uma opção:", [
      { text: "Galeria", onPress: pickImage },
      { text: "Câmera", onPress: takePhoto },
      { text: "Cancelar", style: "cancel" },
    ]);
  };

  // Função para remover anexo
  const removeAttachment = async (index: number) => {
    const updatedAttachments = formData.attachments.filter(
      (_, i) => i !== index
    );
    await updateFormData("attachments", updatedAttachments);
  };

  // Função para abrir modal de assinatura
  const openSignatureModal = () => {
    setShowSignatureModal(true);
  };

  // Função para fechar modal de assinatura
  const closeSignatureModal = () => {
    setShowSignatureModal(false);
  };

  // Função para salvar assinatura
  const saveSignature = async (signature: string) => {
    await updateFormData("clientSignature", signature);
    setShowSignatureModal(false);
    Alert.alert("Sucesso", "Assinatura capturada com sucesso!");
  };

  // Função para limpar assinatura
  const clearSignature = () => {
    if (signatureRef.current) {
      signatureRef.current.clearSignature();
    }
  };

  // Função para confirmar assinatura
  const confirmSignature = () => {
    if (signatureRef.current) {
      signatureRef.current.readSignature();
    }
  };

  // Callback quando a assinatura é capturada
  const handleSignature = (signature: string) => {
    saveSignature(signature);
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
          onPress={() => router.push("/(tabs)")}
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
                <Text className="font-medium">Instalação:</Text>{" "}
                {note.installation}
              </Text>
              <View className="flex-row items-center mb-2">
                <Ionicons name="location" size={16} color="#6B7280" />
                <Text className="text-sm text-gray-500 ml-2 flex-1">
                  {note.address}
                </Text>
              </View>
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

              {/* Botão para adicionar mídia */}
              <TouchableOpacity
                onPress={showMediaOptions}
                className="bg-gray-50 rounded-xl p-4 border-2 border-dashed border-gray-300 items-center mb-3"
              >
                <Ionicons name="camera" size={24} color="#9CA3AF" />
                <Text className="text-gray-500 mt-2">
                  Adicionar fotos ou vídeos
                </Text>
              </TouchableOpacity>

              {/* Lista de anexos */}
              {formData.attachments.length > 0 && (
                <View className="space-y-2">
                  <Text className="text-sm font-medium text-gray-700">
                    Anexos adicionados ({formData.attachments.length})
                  </Text>
                  {formData.attachments.map((attachment, index) => (
                    <View
                      key={index}
                      className="bg-white rounded-lg p-3 border border-gray-200 flex-row items-center"
                    >
                      <View className="flex-1 flex-row items-center">
                        {attachment.type === "image" ? (
                          <Image
                            source={{ uri: attachment.uri }}
                            className="w-12 h-12 rounded-lg mr-3"
                            resizeMode="cover"
                          />
                        ) : (
                          <View className="w-12 h-12 bg-red-100 rounded-lg mr-3 items-center justify-center">
                            <Ionicons
                              name="videocam"
                              size={20}
                              color="#DC2626"
                            />
                          </View>
                        )}
                        <View className="flex-1">
                          <Text
                            className="text-sm font-medium text-gray-900"
                            numberOfLines={1}
                          >
                            {attachment.name}
                          </Text>
                          <Text className="text-xs text-gray-500">
                            {attachment.type === "image" ? "Foto" : "Vídeo"}
                          </Text>
                        </View>
                      </View>
                      <TouchableOpacity
                        onPress={() => removeAttachment(index)}
                        className="w-8 h-8 bg-red-100 rounded-full items-center justify-center ml-2"
                      >
                        <Ionicons name="close" size={16} color="#DC2626" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {/* Client Signature */}
            <View className="mb-4">
              <Text className="text-sm font-medium text-gray-700 mb-2">
                Assinatura do Cliente
              </Text>

              {formData.clientSignature ? (
                <View className="bg-white rounded-xl p-4 border border-gray-200">
                  <View className="flex-row items-center justify-between mb-3">
                    <Text className="text-sm font-medium text-green-600">
                      ✓ Assinatura capturada
                    </Text>
                    <TouchableOpacity
                      onPress={() => updateFormData("clientSignature", "")}
                      className="w-6 h-6 bg-red-100 rounded-full items-center justify-center"
                    >
                      <Ionicons name="close" size={14} color="#DC2626" />
                    </TouchableOpacity>
                  </View>
                  <View className="bg-gray-50 rounded-lg p-3 items-center">
                    <Ionicons
                      name="checkmark-circle"
                      size={32}
                      color="#10B981"
                    />
                    <Text className="text-sm text-gray-600 mt-1">
                      Assinatura digital capturada
                    </Text>
                  </View>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={openSignatureModal}
                  className="bg-gray-50 rounded-xl p-4 border-2 border-dashed border-gray-300 items-center"
                >
                  <Ionicons name="create" size={24} color="#9CA3AF" />
                  <Text className="text-gray-500 mt-2">
                    Capturar assinatura
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Bottom spacing */}
      <View style={{ height: insets.bottom + 20 }} />

      {/* Signature Modal */}
      <Modal
        visible={showSignatureModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View className="flex-1 bg-white" style={{ paddingTop: insets.top }}>
          {/* Header */}
          <View className="bg-white px-6 py-4 flex-row items-center justify-between border-b border-gray-200">
            <TouchableOpacity
              onPress={closeSignatureModal}
              className="w-10 h-10 bg-gray-200 rounded-full items-center justify-center"
            >
              <Ionicons name="close" size={20} color="#374151" />
            </TouchableOpacity>
            <Text className="text-lg font-semibold text-gray-900">
              Assinatura do Cliente
            </Text>
            <TouchableOpacity
              onPress={clearSignature}
              className="w-10 h-10 bg-red-100 rounded-full items-center justify-center"
            >
              <Ionicons name="trash" size={20} color="#DC2626" />
            </TouchableOpacity>
          </View>

          {/* Signature Canvas */}
          <View className="flex-1 bg-gray-50">
            <View className="flex-1 m-4 bg-white rounded-xl border border-gray-200">
              <SignatureCanvas
                ref={signatureRef}
                onOK={handleSignature}
                descriptionText="Assine aqui"
                clearText="Limpar"
                confirmText="Confirmar"
                webStyle={`
                  .m-signature-pad {
                    box-shadow: none;
                    border: none;
                  }
                  .m-signature-pad--body {
                    border: none;
                  }
                  .m-signature-pad--footer {
                    display: none;
                  }
                `}
                style={{
                  flex: 1,
                  backgroundColor: "white",
                }}
              />
            </View>
          </View>

          {/* Footer */}
          <View className="bg-white px-6 py-4 border-t border-gray-200">
            <View className="flex-row space-x-3">
              <TouchableOpacity
                onPress={closeSignatureModal}
                className="flex-1 py-3 px-4 bg-gray-200 rounded-xl"
              >
                <Text className="text-center font-medium text-gray-700">
                  Cancelar
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={confirmSignature}
                className="flex-1 py-3 px-4 bg-blue-500 rounded-xl"
              >
                <Text className="text-center font-medium text-white">
                  Confirmar Assinatura
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
