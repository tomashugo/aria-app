import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import * as Linking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import {
    ActivityIndicator,
    Alert,
    AppState,
    Image,
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SignatureCanvas from "react-native-signature-canvas";
import { WebView } from "react-native-webview";
import ChecklistModal from "../../../components/ChecklistModal";
import { useAuth } from "../../../contexts/AuthContext";
import { useBdi } from "../../../contexts/BdiContext";
import { useSyncManager } from "../../../hooks/use-sync-manager";
import {
    Attachment,
    bdiService,
    CreateMaterialOrderPayload,
    FinalizeOrderPayload,
    MaterialModel,
    MaterialOrderModel,
    NotInspectedOrderPayload,
    WarehouseModel,
} from "../../../services/bdi-service";
import {
    checklistService,
    ChecklistTemplate,
} from "../../../services/checklist-service";
import { storageService } from "../../../services/storage-service";
import { syncService } from "../../../services/sync-service";

// Interface para mapear dados da API para o formato da UI
interface ServiceNote {
  id: string;
  number: string;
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

type NoteStatus = "not_started" | "in_progress" | "completed" | "not_inspected";

interface NoteFormData {
  whatWasDone: string;
  observations: string;
  attachments: Attachment[];
  clientSignature: string;
  materialOrders: MaterialOrderModel[];
  selectedWarehouseId: string | null;
}

// Função para mapear status da API para NoteStatus
const mapApiStatusToNoteStatus = (apiStatus: string): NoteStatus => {
  switch (apiStatus) {
    case "Aberto":
      return "not_started";
    case "Em Andamento":
    case "Iniciado":
      return "in_progress";
    case "Concluído":
    case "Finalizado":
      return "completed";
    case "Não Inspecionado":
      return "not_inspected";
    default:
      return "not_started";
  }
};

export default function NoteDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  
  // Ensure orderId is always a string (not string[])
  const orderId = Array.isArray(id) ? id[0] : id;
  const { user } = useAuth();
  const { orders, isLoading, error, loadBdiOrders, updateOrder } = useBdi();
  const { syncStatus, isOnline } = useSyncManager();
  const insets = useSafeAreaInsets();

  // Função para mapear dados da API para o formato da UI
  const mapOrderToServiceNote = (order: any): ServiceNote => {
    return {
      id: order.id,
      number: order.number,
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

  // Mapear orders para serviceNotes e encontrar a nota atual usando useMemo
  const serviceNotes: ServiceNote[] = useMemo(
    () => orders.map(mapOrderToServiceNote),
    [orders]
  );

  const note = useMemo(
    () => serviceNotes.find((n) => n.id === id),
    [serviceNotes, id]
  );

  // Atualizar status quando a nota mudar
  useEffect(() => {
    if (note?.status) {
      const newStatus = mapApiStatusToNoteStatus(note.status);
      setStatus(newStatus);
    }
  }, [note]);
  const [status, setStatus] = useState<NoteStatus>(
    note?.status ? mapApiStatusToNoteStatus(note.status) : "not_started"
  );
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [elapsedTime, setElapsedTime] = useState<string>("00:00:00");
  const [formData, setFormData] = useState<NoteFormData>({
    whatWasDone: "",
    observations: "",
    attachments: [],
    clientSignature: "",
    materialOrders: [],
    selectedWarehouseId: null,
  });
  const [showSignatureModal, setShowSignatureModal] = useState(false);
  const signatureRef = useRef<any>(null);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [backgroundTime, setBackgroundTime] = useState<Date | null>(null);
  const [isMapLoading, setIsMapLoading] = useState(true);

  // Estados para modal "Não Inspecionado" (Alert.prompt é iOS-only)
  const [notInspectedModalVisible, setNotInspectedModalVisible] =
    useState(false);
  const [notInspectedReason, setNotInspectedReason] = useState("");
  const [notInspectedSubmitting, setNotInspectedSubmitting] = useState(false);

  const submitNotInspected = useCallback(
    async (rawObservation?: string) => {
      const observation = (rawObservation || "").trim();

      if (!observation) {
        Alert.alert("Erro", "É necessário informar o motivo");
        return;
      }

      if (!user?.accessToken) {
        Alert.alert("Erro", "Usuário não autenticado");
        return;
      }

      const payload: NotInspectedOrderPayload = {
        id: orderId as string,
        note: observation,
      };

      const updateLocally = async (pendingSync: boolean) => {
        const currentOrder = orders.find((order) => order.id === orderId);
        if (currentOrder) {
          const updatedOrder = {
            ...currentOrder,
            status: {
              ...currentOrder.status,
              name: pendingSync
                ? "Não Inspecionado (Pendente Sync)"
                : "Não Inspecionado",
            },
            note: observation,
          };
          await updateOrder(orderId as string, updatedOrder);
        }

        setStatus("not_inspected");

        try {
          await AsyncStorage.removeItem(`note_${id}_form_data`);
          await AsyncStorage.removeItem(`timer_${orderId}`);
        } catch {
          // silent
        }
      };

      setNotInspectedSubmitting(true);
      try {
        await bdiService.notInspectedOrder(user.accessToken, payload);
        await updateLocally(false);
        Alert.alert("Sucesso", "Nota marcada como não inspecionada!");
        router.push("/(tabs)");
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "";
        const isNetworkError =
          errorMessage.includes("Network request failed") ||
          errorMessage.includes("Erro de rede") ||
          errorMessage.includes("Timeout") ||
          !isOnline;

        if (isNetworkError) {
          try {
            await syncService.addNotInspectedToQueue(user.accessToken, payload);
            await updateLocally(true);
            Alert.alert(
              "Salvo Offline",
              "A nota foi salva localmente e será sincronizada automaticamente quando a conexão voltar."
            );
            router.push("/(tabs)");
          } catch {
            Alert.alert(
              "Erro",
              "Não foi possível salvar a nota offline. Tente novamente."
            );
          }
        } else {
          Alert.alert(
            "Erro",
            error instanceof Error
              ? error.message
              : "Erro ao marcar como não inspecionada"
          );
        }
      } finally {
        setNotInspectedSubmitting(false);
      }
    },
    [id, isOnline, orderId, orders, router, updateOrder, user?.accessToken]
  );

  // Estados para modal de materiais
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [materialModalStep, setMaterialModalStep] = useState<
    "warehouse" | "material" | "quantity"
  >("warehouse");
  const [warehouses, setWarehouses] = useState<WarehouseModel[]>([]);
  const [materials, setMaterials] = useState<MaterialModel[]>([]);
  const [selectedWarehouse, setSelectedWarehouse] =
    useState<WarehouseModel | null>(null);
  const [selectedMaterial, setSelectedMaterial] =
    useState<MaterialModel | null>(null);
  const [materialQuantity, setMaterialQuantity] = useState<string>("");
  const [isLoadingWarehouses, setIsLoadingWarehouses] = useState(false);
  const [isLoadingMaterials, setIsLoadingMaterials] = useState(false);

  // Estados para checklists
  const [showChecklist, setShowChecklist] = useState(false);
  const [currentChecklist, setCurrentChecklist] =
    useState<ChecklistTemplate | null>(null);
  const [pendingChecklists, setPendingChecklists] = useState<
    ChecklistTemplate[]
  >([]);
  const [checklistTrigger, setChecklistTrigger] = useState<
    "BEFORE_SERVICE" | "AFTER_SERVICE" | null
  >(null);
  const [isLoadingChecklists, setIsLoadingChecklists] = useState(false);

  // Interface local para MaterialOrder com dados do material para exibição
  interface MaterialOrderWithDetails extends MaterialOrderModel {
    materialName?: string;
    materialUnit?: string | null;
  }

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
        await AsyncStorage.setItem(`timer_${orderId}`, JSON.stringify(timerData));
      } catch (error) {
        // Erro silencioso ao salvar estado do timer
      }
    }
  };

  // Carregar estado do timer
  const loadTimerState = async () => {
    try {
      const timerData = await AsyncStorage.getItem(`timer_${orderId}`);
      if (timerData) {
        const parsed = JSON.parse(timerData);
        if (parsed.isRunning && parsed.noteId === id) {
          const savedStartTime = new Date(parsed.startTime);
          setStartTime(savedStartTime);
          setStatus("in_progress");
        }
      }
    } catch (error) {
      // Erro silencioso ao carregar estado do timer
    }
  };

  // Cache form data e timer state
  useEffect(() => {
    const loadCachedData = async () => {
      try {
        const cacheKey = `note_${id}_form_data`;
        const cached = await AsyncStorage.getItem(cacheKey);
        if (cached) {
          const parsedData = JSON.parse(cached);
          setFormData(parsedData);

          // Se houver materialOrders no cache, carregar materials para exibição
          if (
            parsedData.materialOrders &&
            parsedData.materialOrders.length > 0
          ) {
            if (user?.accessToken && materials.length === 0) {
              try {
                setIsLoadingMaterials(true);
                const materialsData = await bdiService.listMaterials(
                  user.accessToken
                );
                setMaterials(materialsData);
              } catch (error) {
                // Erro silencioso ao carregar materiais
              } finally {
                setIsLoadingMaterials(false);
              }
            }
          }

          // Restaurar warehouse selecionado
          if (parsedData.selectedWarehouseId) {
            if (user?.accessToken && warehouses.length === 0) {
              try {
                setIsLoadingWarehouses(true);
                const warehousesData = await bdiService.listWarehouses(
                  user.accessToken
                );
                setWarehouses(warehousesData);
              } catch (error) {
                // Erro silencioso ao carregar warehouses
              } finally {
                setIsLoadingWarehouses(false);
              }
            }
          }
        }

        // Carregar estado do timer
        await loadTimerState();
      } catch (error) {
        // Erro silencioso ao carregar dados do cache
      }
    };

    if (user?.accessToken) {
      loadCachedData();
    }
  }, [id, user?.accessToken]);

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
      // Erro silencioso ao salvar dados no cache
    }
  };

  const updateFormData = async (
    field: keyof NoteFormData,
    value:
      | string
      | string[]
      | Attachment[]
      | MaterialOrderModel[]
      | string
      | null
  ) => {
    const newData = { ...formData, [field]: value };
    setFormData(newData);
    await saveToCache(newData);
  };

  // Função para carregar warehouses (com fallback para cache offline)
  const loadWarehouses = async () => {
    if (!user?.accessToken) {
      Alert.alert("Erro", "Usuário não autenticado");
      return;
    }

    if (warehouses && warehouses.length > 0) return; // Já carregados

    try {
      setIsLoadingWarehouses(true);
      const data = await bdiService.listWarehouses(user.accessToken);
      setWarehouses(data || []);
      // Atualizar cache para uso offline
      if (data && data.length > 0) {
        await storageService.saveWarehousesCache(data);
      }
    } catch (error) {
      // Tentar usar cache offline
      try {
        const cachedWarehouses = await storageService.getWarehousesCache();
        if (cachedWarehouses && cachedWarehouses.length > 0) {
          setWarehouses(cachedWarehouses);
          console.log("[loadWarehouses] Usando cache offline:", cachedWarehouses.length, "almoxarifados");
        } else {
          Alert.alert(
            "Erro",
            "Almoxarifados não disponíveis offline. Conecte-se à internet para carregar."
          );
          setWarehouses([]);
        }
      } catch (cacheError) {
        Alert.alert(
          "Erro",
          error instanceof Error
            ? error.message
            : "Erro ao carregar almoxarifados"
        );
        setWarehouses([]);
      }
    } finally {
      setIsLoadingWarehouses(false);
    }
  };

  // Função para carregar materials (com fallback para cache offline)
  const loadMaterials = async () => {
    if (!user?.accessToken) {
      Alert.alert("Erro", "Usuário não autenticado");
      return;
    }

    if (materials && materials.length > 0) return; // Já carregados

    try {
      setIsLoadingMaterials(true);
      const data = await bdiService.listMaterials(user.accessToken);
      setMaterials(data || []);
      // Atualizar cache para uso offline
      if (data && data.length > 0) {
        await storageService.saveMaterialsCache(data);
      }
    } catch (error) {
      // Tentar usar cache offline
      try {
        const cachedMaterials = await storageService.getMaterialsCache();
        if (cachedMaterials && cachedMaterials.length > 0) {
          setMaterials(cachedMaterials);
          console.log("[loadMaterials] Usando cache offline:", cachedMaterials.length, "materiais");
        } else {
          Alert.alert(
            "Erro",
            "Materiais não disponíveis offline. Conecte-se à internet para carregar."
          );
          setMaterials([]);
        }
      } catch (cacheError) {
        Alert.alert(
          "Erro",
          error instanceof Error ? error.message : "Erro ao carregar materiais"
        );
        setMaterials([]);
      }
    } finally {
      setIsLoadingMaterials(false);
    }
  };

  // Função para abrir modal de adição de material
  const openMaterialModal = async () => {
    if (!user?.accessToken) {
      Alert.alert("Erro", "Usuário não autenticado");
      return;
    }

    // Se já temos warehouse selecionado no formData, usar ele
    if (formData.selectedWarehouseId && warehouses && warehouses.length > 0) {
      const warehouse = warehouses.find(
        (w) => w.id === formData.selectedWarehouseId
      );
      if (warehouse) {
        setSelectedWarehouse(warehouse);
        setMaterialModalStep("material");
        // Carregar materials se necessário
        if (!materials || materials.length === 0) {
          await loadMaterials();
        }
        setShowMaterialModal(true);
        return;
      }
    }

    // Carregar warehouses primeiro
    setShowMaterialModal(true);
    setMaterialModalStep("warehouse");

    try {
      await loadWarehouses();
    } catch (error) {
      // Erro já foi tratado no loadWarehouses
    }

    // Carregar materials se necessário (em background)
    if (!materials || materials.length === 0) {
      loadMaterials().catch(() => {
        // Erro silencioso, já será tratado no loadMaterials
      });
    }
  };

  // Função para fechar modal de adição de material
  const closeMaterialModal = () => {
    setShowMaterialModal(false);
    setMaterialModalStep("warehouse");
    setSelectedWarehouse(null);
    setSelectedMaterial(null);
    setMaterialQuantity("");
  };

  // Função para selecionar warehouse
  const handleSelectWarehouse = (warehouse: WarehouseModel) => {
    setSelectedWarehouse(warehouse);
    updateFormData("selectedWarehouseId", warehouse.id);
    setMaterialModalStep("material");
  };

  // Função para selecionar material
  const handleSelectMaterial = (material: MaterialModel) => {
    setSelectedMaterial(material);
    setMaterialModalStep("quantity");
  };

  // Função para confirmar adição de material
  const handleAddMaterial = async () => {
    if (!selectedWarehouse || !selectedMaterial || !materialQuantity) {
      Alert.alert("Erro", "Preencha todos os campos");
      return;
    }

    const quantity = parseFloat(materialQuantity);
    if (isNaN(quantity) || quantity <= 0) {
      Alert.alert("Erro", "Quantidade inválida");
      return;
    }

    // Criar MaterialOrder localmente
    const newMaterialOrder: MaterialOrderModel = {
      id: `temp_${Date.now()}_${Math.random()}`, // ID temporário
      quantity: quantity,
      orderId: orderId as string,
      materialId: selectedMaterial.id,
      warehouseId: selectedWarehouse.id,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Adicionar à lista
    const updatedMaterialOrders = [
      ...formData.materialOrders,
      newMaterialOrder,
    ];
    await updateFormData("materialOrders", updatedMaterialOrders);

    // Limpar seleções e fechar modal
    closeMaterialModal();
    Alert.alert("Sucesso", "Material adicionado com sucesso!");
  };

  // Função para remover material
  const handleRemoveMaterial = async (materialOrderId: string) => {
    const updatedMaterialOrders = formData.materialOrders.filter(
      (mo) => mo.id !== materialOrderId
    );
    await updateFormData("materialOrders", updatedMaterialOrders);
  };

  const getStatusColor = (status: NoteStatus) => {
    switch (status) {
      case "not_started":
        return "bg-gray-500";
      case "in_progress":
        return "bg-yellow-500";
      case "completed":
        return "bg-green-500";
      case "not_inspected":
        return "bg-orange-500";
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
      case "not_inspected":
        return "Não Inspecionado";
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
    if (status === "not_inspected") return false;
    if (status === "not_started" && newStatus === "in_progress") return true;
    if (status === "in_progress" && newStatus === "completed") return true;
    return false;
  };

  const canMarkAsNotInspected = () => {
    return status === "not_started" || status === "in_progress";
  };

  const handleStatusChange = async (newStatus: NoteStatus) => {
    console.log("[handleStatusChange] Called with newStatus:", newStatus);
    console.log("[handleStatusChange] Current status:", status);
    
    if (!canChangeStatus(newStatus)) {
      console.log("[handleStatusChange] Cannot change status - canChangeStatus returned false");
      Alert.alert("Erro", "Não é possível alterar o status nesta sequência");
      return;
    }

    if (newStatus === "in_progress") {
      console.log("[handleStatusChange] Starting BEFORE_SERVICE checklist check...");
      // Check for BEFORE_SERVICE checklists before starting
      if (user?.accessToken) {
        setIsLoadingChecklists(true);
        try {
          console.log("[handleStatusChange] Fetching BEFORE_SERVICE checklists...");
          const checklists = await checklistService.listTemplates(
            user.accessToken,
            "BEFORE_SERVICE"
          );

          console.log("[handleStatusChange] BEFORE_SERVICE checklists found:", checklists.length);

          const requiredChecklists = checklists.filter((c) => c.isRequired);
          const optionalChecklists = checklists.filter((c) => !c.isRequired);
          const allChecklists = [...requiredChecklists, ...optionalChecklists];

          console.log("[handleStatusChange] Total checklists to process:", allChecklists.length);

          if (allChecklists.length > 0) {
            console.log("[handleStatusChange] Showing first checklist:", allChecklists[0].name);
            console.log("[handleStatusChange] Order ID from route:", orderId);
            // Store checklists and show the first one
            setPendingChecklists(allChecklists.slice(1));
            setCurrentChecklist(allChecklists[0]);
            setChecklistTrigger("BEFORE_SERVICE");
            setShowChecklist(true);
            setIsLoadingChecklists(false);
            return; // Wait for checklist completion
          } else {
            console.log("[handleStatusChange] No BEFORE_SERVICE checklists found, proceeding...");
          }
        } catch (checklistError) {
          // If checklist fetch fails, continue without it (non-blocking)
          console.warn("[handleStatusChange] Erro ao carregar checklists:", checklistError);
        }
        setIsLoadingChecklists(false);
      } else {
        console.log("[handleStatusChange] No access token, skipping checklist check");
      }

      // No checklists, proceed directly
      console.log("[handleStatusChange] Proceeding with start service...");
      proceedWithStartService();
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
      setStartTime(null);
      AsyncStorage.removeItem(`timer_${orderId}`);
    }

    setStatus(newStatus);
  };

  const proceedWithStartService = () => {
    const newStartTime = new Date();
    setStartTime(newStartTime);
    setIsTimerRunning(true);
    setStatus("in_progress");
    // Salvar estado do timer imediatamente
    setTimeout(() => saveTimerState(), 100);
  };

  const handleChecklistComplete = async () => {
    setShowChecklist(false);

    // Check if there are more checklists to complete
    if (pendingChecklists.length > 0) {
      const nextChecklist = pendingChecklists[0];
      setPendingChecklists(pendingChecklists.slice(1));
      setCurrentChecklist(nextChecklist);
      setShowChecklist(true);
      return;
    }

    // All checklists completed, proceed based on trigger
    setCurrentChecklist(null);

    if (checklistTrigger === "BEFORE_SERVICE") {
      proceedWithStartService();
    } else if (checklistTrigger === "AFTER_SERVICE") {
      await proceedWithFinalize();
    }

    setChecklistTrigger(null);
  };

  const handleChecklistCancel = () => {
    // If checklist is required, don't allow cancel
    if (currentChecklist?.isRequired) {
      Alert.alert(
        "Checklist Obrigatório",
        `Este checklist é obrigatório para ${
          checklistTrigger === "BEFORE_SERVICE"
            ? "iniciar o serviço"
            : "finalizar o serviço"
        }. Por favor, preencha todos os campos.`,
        [{ text: "OK" }]
      );
      return;
    }

    // If not required, skip this checklist
    handleChecklistSkip();
  };

  const handleChecklistSkip = async () => {
    setShowChecklist(false);

    // Check if there are more checklists to complete
    if (pendingChecklists.length > 0) {
      const nextChecklist = pendingChecklists[0];
      setPendingChecklists(pendingChecklists.slice(1));
      setCurrentChecklist(nextChecklist);
      setShowChecklist(true);
      return;
    }

    // All checklists processed, proceed based on trigger
    setCurrentChecklist(null);

    if (checklistTrigger === "BEFORE_SERVICE") {
      proceedWithStartService();
    } else if (checklistTrigger === "AFTER_SERVICE") {
      await proceedWithFinalize();
    }

    setChecklistTrigger(null);
  };

  const handleSave = async () => {
    console.log("[handleSave] Called");
    console.log("[handleSave] orderId:", orderId);
    
    if (!user?.accessToken) {
      console.log("[handleSave] No access token");
      Alert.alert("Erro", "Usuário não autenticado");
      return;
    }

    // Validate required field
    if (!formData.whatWasDone.trim()) {
      console.log("[handleSave] whatWasDone is empty");
      Alert.alert(
        "Erro",
        "É necessário preencher o campo 'O que foi realizado'"
      );
      return;
    }

    console.log("[handleSave] Starting AFTER_SERVICE checklist check...");
    // Check for AFTER_SERVICE checklists before finalizing
    setIsLoadingChecklists(true);
    try {
      console.log("[handleSave] Fetching AFTER_SERVICE checklists...");
      const checklists = await checklistService.listTemplates(
        user.accessToken,
        "AFTER_SERVICE"
      );

      console.log("[handleSave] AFTER_SERVICE checklists found:", checklists.length);

      const requiredChecklists = checklists.filter((c) => c.isRequired);
      const optionalChecklists = checklists.filter((c) => !c.isRequired);
      const allChecklists = [...requiredChecklists, ...optionalChecklists];

      console.log("[handleSave] Total checklists to process:", allChecklists.length);

      if (allChecklists.length > 0) {
        console.log("[handleSave] Showing first checklist:", allChecklists[0].name);
        // Store checklists and show the first one
        setPendingChecklists(allChecklists.slice(1));
        setCurrentChecklist(allChecklists[0]);
        setChecklistTrigger("AFTER_SERVICE");
        setShowChecklist(true);
        setIsLoadingChecklists(false);
        return; // Wait for checklist completion
      } else {
        console.log("[handleSave] No AFTER_SERVICE checklists found, proceeding...");
      }
    } catch (checklistError) {
      // If checklist fetch fails, continue without it (non-blocking)
      console.warn("[handleSave] Erro ao carregar checklists:", checklistError);
    }
    setIsLoadingChecklists(false);

    // No checklists, proceed directly
    console.log("[handleSave] Proceeding with finalize...");
    await proceedWithFinalize();
  };

  const proceedWithFinalize = async () => {
    if (!user?.accessToken) {
      Alert.alert("Erro", "Usuário não autenticado");
      return;
    }

    // Lógica do botão "Finalizar": parar e limpar cronômetro antes de salvar
    if (isTimerRunning && startTime) {
      setIsTimerRunning(false);
      setStartTime(null);
      try {
        await AsyncStorage.removeItem(`timer_${orderId}`);
      } catch (error) {
        // Erro silencioso ao remover timer
      }
    }

    // Atualizar status para "completed" antes de finalizar
    setStatus("completed");

    // Calculate timeSpent in minutes from elapsedTime string (HH:MM:SS)
    const timeParts = elapsedTime.split(":");
    const hours = parseInt(timeParts[0], 10);
    const minutes = parseInt(timeParts[1], 10);
    const seconds = parseInt(timeParts[2], 10);
    const timeSpent = hours * 60 + minutes + seconds / 60;

    // Build payload
    const payload: FinalizeOrderPayload = {
      id: orderId as string,
      note: formData.observations,
      workDone: formData.whatWasDone,
      materials: "", // Campo não utilizado mais, mantido para compatibilidade com API
      timeSpent: timeSpent,
      closedAt: new Date().toISOString(),
      attachments: [], // Arquivos são enviados via FormData, não como strings
    };
    

    // Convert formData.attachments to Attachment[] type
    const attachments: Attachment[] = formData.attachments.map((att) => ({
      uri: att.uri,
      type: att.type,
      name: att.name,
    }));

    // Função auxiliar para finalizar localmente
    const finalizeLocally = async (pendingSync: boolean) => {
      // Update the order status locally
      const currentOrder = orders.find((order) => order.id === orderId);
      if (currentOrder) {
        const updatedOrder = {
          ...currentOrder,
          status: {
            ...currentOrder.status,
            name: pendingSync ? "Finalizado (Pendente Sync)" : "Finalizado",
          },
          closedAt: new Date().toISOString(),
          note: formData.observations,
        };
        await updateOrder(orderId as string, updatedOrder);
      }

      // Clear form data and timer
      const cleanFormData: NoteFormData = {
        whatWasDone: "",
        observations: "",
        attachments: [],
        clientSignature: "",
        materialOrders: [],
        selectedWarehouseId: null,
      };
      setFormData(cleanFormData);

      // Reset timer state
      setStatus("not_started");
      setStartTime(null);
      setElapsedTime("00:00:00");
      setIsTimerRunning(false);

      // Clear cache
      try {
        await AsyncStorage.removeItem(`note_${id}_form_data`);
        await AsyncStorage.removeItem(`timer_${orderId}`);
      } catch (error) {
        // Erro silencioso ao limpar cache
      }
    };

    // Tentar enviar online primeiro
    try {
      // Call finalizeOrder API with attachments and client signature
      await bdiService.finalizeOrder(user.accessToken, payload, {
        attachments,
        clientSignature: formData.clientSignature || undefined,
      });

      // Create MaterialOrders if there are any
      if (formData.materialOrders && formData.materialOrders.length > 0) {
        const materialOrderPromises = formData.materialOrders.map(
          async (materialOrder) => {
            try {
              const createPayload: CreateMaterialOrderPayload = {
                quantity: materialOrder.quantity,
                materialId: materialOrder.materialId,
                warehouseId: materialOrder.warehouseId,
                orderId: orderId as string,
              };
              await bdiService.createMaterialOrder(
                user.accessToken,
                createPayload
              );
              return { success: true, materialOrder };
            } catch (error) {
              // Se falhar, adicionar à fila offline
              await syncService.addMaterialOrderToQueue(user.accessToken, {
                quantity: materialOrder.quantity,
                materialId: materialOrder.materialId,
                warehouseId: materialOrder.warehouseId,
                orderId: orderId as string,
              });
              return { success: false, materialOrder, queued: true };
            }
          }
        );

        await Promise.allSettled(materialOrderPromises);
      }

      await finalizeLocally(false);
      Alert.alert("Sucesso", "Nota finalizada com sucesso!");
      router.push("/(tabs)");
    } catch (error) {
      // Se falhou e estamos offline, salvar na fila
      const errorMessage = error instanceof Error ? error.message : "";
      const isNetworkError =
        errorMessage.includes("Network request failed") ||
        errorMessage.includes("Erro de rede") ||
        errorMessage.includes("Timeout") ||
        !isOnline;

      if (isNetworkError) {
        try {
          // Adicionar à fila de sincronização offline
          await syncService.addFinalizeOrderToQueue(
            user.accessToken,
            payload,
            attachments,
            formData.clientSignature || undefined
          );

          // Adicionar MaterialOrders à fila também
          if (formData.materialOrders && formData.materialOrders.length > 0) {
            for (const materialOrder of formData.materialOrders) {
              await syncService.addMaterialOrderToQueue(user.accessToken, {
                quantity: materialOrder.quantity,
                materialId: materialOrder.materialId,
                warehouseId: materialOrder.warehouseId,
                orderId: orderId as string,
              });
            }
          }

          await finalizeLocally(true);
          Alert.alert(
            "Salvo Offline",
            "A nota foi salva localmente e será sincronizada automaticamente quando a conexão voltar."
          );
          router.push("/(tabs)");
        } catch (offlineError) {
          Alert.alert(
            "Erro",
            "Não foi possível salvar a nota offline. Tente novamente."
          );
        }
      } else {
        Alert.alert(
          "Erro",
          error instanceof Error ? error.message : "Erro ao finalizar nota"
        );
      }
    }
  };

  const handleNotInspected = () => {
    if (!canMarkAsNotInspected()) {
      Alert.alert("Erro", "Não é possível marcar como não inspecionada neste status.");
      return;
    }

    // Alert.prompt é iOS-only; no Android abrimos um modal com TextInput.
    if (Platform.OS === "ios") {
      Alert.prompt(
        "Não Inspecionado",
        "Por favor, informe o motivo pelo qual esta nota não será inspecionada:",
        [
          { text: "Cancelar", style: "cancel" },
          {
            text: "Confirmar",
            onPress: async (observation?: string) => {
              await submitNotInspected(observation);
            },
          },
        ],
        "plain-text",
        "",
        "default"
      );
      return;
    }

    setNotInspectedReason("");
    setNotInspectedModalVisible(true);
  };

  // Função para solicitar permissões
  const requestPermissions = async () => {
    const { status: cameraStatus } =
      await ImagePicker.requestCameraPermissionsAsync();
    const { status: mediaLibraryStatus } =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (cameraStatus !== "granted" || mediaLibraryStatus !== "granted") {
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
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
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

  // Função para gravar vídeo
  const takeVideo = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Videos,
      allowsEditing: true,
      quality: 1.0,
      videoMaxDuration: 300, // 5 minutos máximo
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const videoExtension = asset.uri.split(".").pop()?.toLowerCase() || "mp4";
      const newAttachment = {
        uri: asset.uri,
        type: "video",
        name: `video_${Date.now()}.${videoExtension}`,
      };

      const updatedAttachments = [...formData.attachments, newAttachment];
      await updateFormData("attachments", updatedAttachments);
    }
  };

  // Função para mostrar opções de mídia
  const showMediaOptions = () => {
    Alert.alert("Adicionar Mídia", "Escolha uma opção:", [
      { text: "Galeria", onPress: pickImage },
      { text: "Foto", onPress: takePhoto },
      { text: "Vídeo", onPress: takeVideo },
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

  // Função para abrir Waze com as coordenadas
  const openWaze = async (latitude: number, longitude: number) => {
    try {
      const wazeUrl = `waze://?ll=${latitude},${longitude}&navigate=yes`;
      const canOpen = await Linking.canOpenURL(wazeUrl);

      if (canOpen) {
        await Linking.openURL(wazeUrl);
      } else {
        // Se o Waze não estiver instalado, abrir no navegador
        const webUrl = `https://waze.com/ul?ll=${latitude},${longitude}&navigate=yes`;
        await Linking.openURL(webUrl);
      }
    } catch (error) {
      Alert.alert(
        "Erro",
        "Não foi possível abrir o Waze. Verifique se o aplicativo está instalado."
      );
    }
  };

  // Função para gerar HTML do Google Maps
  const generateMapHTML = (latitude: number, longitude: number) => {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
          <meta name="apple-mobile-web-app-capable" content="yes">
          <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
          <style>
            * {
              margin: 0;
              padding: 0;
              box-sizing: border-box;
            }
            body, html {
              height: 100%;
              width: 100%;
              overflow: hidden;
              background: #f3f4f6;
            }
            #map {
              height: 100%;
              width: 100%;
            }
            #loading {
              position: absolute;
              top: 50%;
              left: 50%;
              transform: translate(-50%, -50%);
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              color: #6B7280;
              font-size: 14px;
            }
          </style>
        </head>
        <body>
          <div id="loading">Carregando mapa...</div>
          <div id="map"></div>
          <script>
            window.initMap = function() {
              const loading = document.getElementById('loading');
              if (loading) loading.style.display = 'none';
              
              const location = { lat: ${latitude}, lng: ${longitude} };
              const mapElement = document.getElementById("map");
              
              const map = new google.maps.Map(mapElement, {
                zoom: 16,
                center: location,
                mapTypeControl: true,
                streetViewControl: false,
                fullscreenControl: false,
                zoomControl: true,
                mapTypeId: 'roadmap',
                gestureHandling: 'greedy'
              });
              
              const marker = new google.maps.Marker({
                position: location,
                map: map,
                title: "Local de Serviço",
                animation: google.maps.Animation.DROP,
              });
              
              // Remover tooltip/info window - manter apenas o pin
            };
            
            window.onerror = function(msg, url, line) {
              // Erro silencioso no mapa
              return false;
            };
          </script>
          <script 
            src="https://maps.googleapis.com/maps/api/js?key=${process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY}&callback=initMap&libraries=places&v=weekly" 
            async 
            defer
          ></script>
        </body>
      </html>
    `;
  };

  // Loading state
  if (isLoading) {
    return (
      <View
        className="flex-1 bg-gray-50 items-center justify-center"
        style={{ paddingTop: insets.top }}
      >
        <ActivityIndicator size="large" color="#3B82F6" />
        <Text className="text-gray-600 mt-4">
          Carregando detalhes da nota...
        </Text>
      </View>
    );
  }

  // Error state
  if (error) {
    return (
      <View
        className="flex-1 bg-gray-50 items-center justify-center px-6"
        style={{ paddingTop: insets.top }}
      >
        <Ionicons name="alert-circle" size={48} color="#DC2626" />
        <Text className="text-lg font-semibold text-gray-900 mt-4 mb-2">
          Erro ao carregar
        </Text>
        <Text className="text-gray-600 text-center mb-6">{error}</Text>
        <TouchableOpacity
          onPress={() => loadBdiOrders()}
          className="bg-blue-500 px-6 py-3 rounded-lg"
        >
          <Text className="text-white font-medium">Tentar novamente</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Not found state
  if (!note) {
    return (
      <View
        className="flex-1 bg-gray-50 items-center justify-center px-6"
        style={{ paddingTop: insets.top }}
      >
        <Ionicons name="document-outline" size={48} color="#9CA3AF" />
        <Text className="text-lg font-semibold text-gray-900 mt-4 mb-2">
          Nota não encontrada
        </Text>
        <Text className="text-gray-600 text-center mb-6">
          A nota de serviço não foi encontrada ou não está disponível.
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="bg-gray-500 px-6 py-3 rounded-lg"
        >
          <Text className="text-white font-medium">Voltar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Block finalized notes (including pending sync status)
  const isNoteFinalized =
    note.status === "Concluído" ||
    note.status === "Finalizado" ||
    note.status === "Finalizado (Pendente Sync)" ||
    note.status === "Não Inspecionado" ||
    note.status === "Não Inspecionado (Pendente Sync)";

  if (isNoteFinalized) {
    return (
      <View
        className="flex-1 bg-gray-50 items-center justify-center px-6"
        style={{ paddingTop: insets.top }}
      >
        <Ionicons name="checkmark-circle" size={48} color="#059669" />
        <Text className="text-lg font-semibold text-gray-900 mt-4 mb-2">
          Nota Finalizada
        </Text>
        <Text className="text-gray-600 text-center mb-6">
          Esta nota já foi finalizada e não pode mais ser editada.
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="bg-gray-500 px-6 py-3 rounded-lg"
        >
          <Text className="text-white font-medium">Voltar</Text>
        </TouchableOpacity>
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
        <View className="flex-1 items-center">
          <Text className="text-lg font-semibold text-gray-900">
            Detalhes da Nota
          </Text>
          <Text className="text-xs text-gray-600">{user?.name}</Text>
        </View>
        <TouchableOpacity
          onPress={handleSave}
          className="w-10 h-10 bg-blue-500 rounded-full items-center justify-center"
        >
          <Ionicons name="save" size={20} color="white" />
        </TouchableOpacity>
      </View>

      {/* Indicador de Status Offline/Sync */}
      {(!isOnline || syncStatus.pendingOrders > 0) && (
        <View
          className={`mx-6 mt-3 p-3 rounded-lg flex-row items-center ${
            !isOnline ? "bg-orange-100" : "bg-blue-100"
          }`}
        >
          <Ionicons
            name={!isOnline ? "cloud-offline" : "sync"}
            size={18}
            color={!isOnline ? "#EA580C" : "#2563EB"}
          />
          <Text
            className={`ml-2 text-sm font-medium ${
              !isOnline ? "text-orange-700" : "text-blue-700"
            }`}
          >
            {!isOnline
              ? "Modo Offline - Dados serão sincronizados quando conectar"
              : `${syncStatus.pendingOrders} nota(s) pendente(s) de sincronização`}
          </Text>
          {syncStatus.isSyncing && (
            <ActivityIndicator size="small" color="#2563EB" style={{ marginLeft: 8 }} />
          )}
        </View>
      )}

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 20 }}
        showsVerticalScrollIndicator={false}
      >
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

          {/* Map Section */}
          {note.coordinates.latitude && note.coordinates.longitude && (
            <View className="border-t border-gray-200 pt-4 mt-4">
              <View className="flex-row items-center justify-between mb-3">
                <View className="flex-row items-center">
                  <Text className="text-lg font-semibold text-gray-900">
                    Localização no Mapa
                  </Text>
                  {isMapLoading && (
                    <ActivityIndicator
                      size="small"
                      color="#3B82F6"
                      style={{ marginLeft: 8 }}
                    />
                  )}
                </View>
                <TouchableOpacity
                  onPress={() => {
                    if (
                      note.coordinates.latitude &&
                      note.coordinates.longitude
                    ) {
                      openWaze(
                        note.coordinates.latitude,
                        note.coordinates.longitude
                      );
                    }
                  }}
                  className="bg-green-500 px-3 py-1 rounded-full"
                >
                  <Text className="text-xs font-bold text-white">
                    🧭 Abrir no Waze
                  </Text>
                </TouchableOpacity>
              </View>
              <View
                className="rounded-xl overflow-hidden border-2 border-blue-200 bg-gray-100"
                style={{ height: 300 }}
              >
                {isMapLoading && (
                  <View className="absolute inset-0 items-center justify-center z-10 bg-white">
                    <ActivityIndicator size="large" color="#3B82F6" />
                    <Text className="text-gray-600 mt-3 text-sm font-medium">
                      Carregando Google Maps...
                    </Text>
                    <Text className="text-gray-400 mt-1 text-xs">
                      Via WebView (não é mapa nativo)
                    </Text>
                  </View>
                )}
                <WebView
                  originWhitelist={["*"]}
                  source={{
                    html: generateMapHTML(
                      note.coordinates.latitude,
                      note.coordinates.longitude
                    ),
                  }}
                  style={{ flex: 1, backgroundColor: "#f3f4f6" }}
                  javaScriptEnabled={true}
                  domStorageEnabled={true}
                  startInLoadingState={true}
                  scalesPageToFit={true}
                  scrollEnabled={false}
                  bounces={false}
                  allowsInlineMediaPlayback={true}
                  mediaPlaybackRequiresUserAction={false}
                  allowsFullscreenVideo={false}
                  geolocationEnabled={true}
                  onLoadStart={() => {
                    setIsMapLoading(true);
                  }}
                  onLoadEnd={() => {
                    setIsMapLoading(false);
                  }}
                  onError={(syntheticEvent) => {
                    const { nativeEvent } = syntheticEvent;
                    // Erro silencioso do WebView
                    setIsMapLoading(false);
                    Alert.alert(
                      "Erro ao carregar mapa",
                      "Não foi possível carregar o Google Maps. Verifique sua conexão."
                    );
                  }}
                  onHttpError={(syntheticEvent) => {
                    const { nativeEvent } = syntheticEvent;
                    // Erro silencioso do WebView HTTP
                  }}
                  onMessage={(event) => {
                    // Mensagens do WebView podem ser processadas aqui se necessário
                  }}
                />
              </View>
              <View className="mt-2 bg-green-50 p-3 rounded-lg border border-green-200">
                <Text className="text-xs text-green-800 font-medium">
                  ✅ Use o botão "Abrir no Waze" para navegação
                </Text>
                <Text className="text-xs text-green-600 mt-1">
                  Coordenadas: {note.coordinates.latitude.toFixed(6)},{" "}
                  {note.coordinates.longitude.toFixed(6)}
                </Text>
              </View>
            </View>
          )}

          {/* Status Section */}
          <View className="border-t border-gray-200 pt-4 mt-4">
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
            <View className="space-y-6 gap-2">
              {/* Botão Iniciar */}
              <TouchableOpacity
                onPress={() => handleStatusChange("in_progress")}
                disabled={!canChangeStatus("in_progress")}
                className={`py-4 px-6 rounded-xl ${
                  canChangeStatus("in_progress")
                    ? "bg-yellow-500"
                    : "bg-gray-300"
                }`}
              >
                <Text
                  className={`text-center font-semibold text-base ${
                    canChangeStatus("in_progress")
                      ? "text-white"
                      : "text-gray-500"
                  }`}
                >
                  Iniciar
                </Text>
              </TouchableOpacity>

              {/* Separator line */}
              <View className="flex-row items-center">
                <View className="flex-1 h-px bg-gray-200" />
                <Text className="px-4 text-xs text-gray-400 font-medium">
                  OU
                </Text>
                <View className="flex-1 h-px bg-gray-200" />
              </View>

              {/* Second row: Não Inspecionado */}
              <TouchableOpacity
                onPress={handleNotInspected}
                className={`py-4 px-6 rounded-xl ${
                  canMarkAsNotInspected() ? "bg-orange-500" : "bg-gray-300"
                }`}
              >
                <Text
                  className={`text-center font-semibold text-base ${
                    canMarkAsNotInspected() ? "text-white" : "text-gray-500"
                  }`}
                >
                  Não Inspecionado
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Not Inspected Section - Only show if status is not_inspected */}
        {status === "not_inspected" && (
          <View className="bg-orange-50 mx-6 mt-6 rounded-2xl p-6 shadow-sm border border-orange-200">
            <View className="flex-row items-center mb-4">
              <View className="w-10 h-10 bg-orange-500 rounded-full items-center justify-center mr-4">
                <Ionicons name="close-circle" size={20} color="white" />
              </View>
              <View className="flex-1">
                <Text className="text-lg font-semibold text-orange-800">
                  Nota Marcada como Não Inspecionada
                </Text>
                <Text className="text-orange-600 text-sm">
                  Esta nota não será executada
                </Text>
              </View>
            </View>

            <View className="bg-white rounded-xl p-4 border border-orange-200">
              <Text className="text-sm font-medium text-gray-700 mb-2">
                Motivo registrado:
              </Text>
              <Text className="text-gray-900 text-base leading-5">
                {note?.note || "Motivo não especificado"}
              </Text>
            </View>

            <View className="mt-4 bg-orange-100 rounded-lg p-3">
              <Text className="text-orange-800 text-sm font-medium">
                ℹ️ Esta nota foi marcada como não inspecionada e não pode mais
                ser executada.
              </Text>
            </View>
          </View>
        )}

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

            {/* Materials Section */}
            <View className="mb-4">
              <Text className="text-sm font-medium text-gray-700 mb-2">
                Materiais Utilizados
              </Text>

              {/* Lista de materiais adicionados */}
              {formData.materialOrders &&
                formData.materialOrders.length > 0 && (
                  <View className="mb-3 space-y-2">
                    {formData.materialOrders.map((materialOrder) => {
                      const material = materials?.find(
                        (m) => m.id === materialOrder.materialId
                      );
                      return (
                        <View
                          key={materialOrder.id}
                          className="bg-gray-50 rounded-xl mb-2 p-4 border border-gray-200 flex-row items-center justify-between"
                        >
                          <View className="flex-1">
                            <Text className="text-base font-medium text-gray-900">
                              {material?.name || "Material desconhecido"}
                            </Text>
                            <Text className="text-sm text-gray-600">
                              {materialOrder.quantity} {material?.unit || "un"}
                            </Text>
                          </View>
                          <TouchableOpacity
                            onPress={() =>
                              handleRemoveMaterial(materialOrder.id)
                            }
                            className="w-8 h-8 bg-red-100 rounded-full items-center justify-center ml-2"
                          >
                            <Ionicons name="close" size={16} color="#DC2626" />
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </View>
                )}

              {/* Botão para adicionar material */}
              <TouchableOpacity
                onPress={openMaterialModal}
                className="bg-gray-50 rounded-xl p-4 border-2 border-dashed border-gray-300 items-center"
              >
                <Ionicons name="add-circle" size={24} color="#9CA3AF" />
                <Text className="text-gray-500 mt-2">Adicionar Material</Text>
              </TouchableOpacity>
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
                      className="bg-white mb-2 rounded-lg p-3 border border-gray-200 flex-row items-center"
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

      {/* Bottom spacing - removed to use full screen */}

      {/* Not Inspected Modal (Android / cross-platform fallback) */}
      <Modal
        visible={notInspectedModalVisible}
        transparent={true}
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => {
          if (!notInspectedSubmitting) setNotInspectedModalVisible(false);
        }}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            paddingHorizontal: 24,
            backgroundColor: "rgba(0,0,0,0.5)",
          }}
        >
          <View
            style={{
              backgroundColor: "white",
              borderRadius: 16,
              padding: 16,
            }}
          >
            <Text style={{ fontSize: 18, fontWeight: "600", marginBottom: 8, color: "#111827" }}>
              Não Inspecionado
            </Text>
            <Text style={{ fontSize: 14, color: "#4B5563", marginBottom: 12 }}>
              Informe o motivo pelo qual esta nota não será inspecionada:
            </Text>

            <TextInput
              value={notInspectedReason}
              onChangeText={setNotInspectedReason}
              placeholder="Digite o motivo..."
              multiline
              numberOfLines={4}
              editable={!notInspectedSubmitting}
              textAlignVertical="top"
              style={{
                backgroundColor: "#F9FAFB",
                borderRadius: 12,
                padding: 12,
                color: "#111827",
                minHeight: 100,
              }}
            />

            <View style={{ flexDirection: "row", marginTop: 16 }}>
              <TouchableOpacity
                onPress={() => setNotInspectedModalVisible(false)}
                disabled={notInspectedSubmitting}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  paddingHorizontal: 12,
                  borderRadius: 12,
                  marginRight: 8,
                  backgroundColor: "#E5E7EB",
                  opacity: notInspectedSubmitting ? 0.7 : 1,
                }}
              >
                <Text style={{ textAlign: "center", fontWeight: "500", color: "#374151" }}>
                  Cancelar
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={async () => {
                  if (!notInspectedReason.trim()) {
                    Alert.alert("Erro", "É necessário informar o motivo");
                    return;
                  }
                  await submitNotInspected(notInspectedReason);
                  // A função navega para /(tabs) em sucesso/offline; aqui só fechamos por segurança
                  setNotInspectedModalVisible(false);
                }}
                disabled={notInspectedSubmitting}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  paddingHorizontal: 12,
                  borderRadius: 12,
                  marginLeft: 8,
                  backgroundColor: notInspectedSubmitting ? "#FDBA74" : "#F97316",
                }}
              >
                <Text style={{ textAlign: "center", fontWeight: "500", color: "white" }}>
                  {notInspectedSubmitting ? "Salvando..." : "Confirmar"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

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
          <View className="bg-white" style={{ flex: 1 }}>
            <SignatureCanvas
              ref={signatureRef}
              onOK={handleSignature}
              descriptionText="Assine aqui"
              clearText="Limpar"
              confirmText="Confirmar"
              webStyle={`
                body, html {
                  margin: 0;
                  padding: 0;
                  width: 100%;
                  height: 100%;
                }
                .m-signature-pad {
                  box-shadow: none;
                  border: none;
                  width: 100%;
                  height: 100%;
                  position: absolute;
                  top: 0;
                  left: 0;
                  right: 0;
                  bottom: 0;
                }
                .m-signature-pad--body {
                  border: none;
                  height: 100%;
                }
                canvas {
                  width: 100% !important;
                  height: 100% !important;
                  touch-action: none;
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

          {/* Footer */}
          <View className="bg-white px-6 py-3 border-t border-gray-200">
            <View className="flex-row space-x-3">
              <TouchableOpacity
                onPress={closeSignatureModal}
                className="flex-1 py-3 px-4 bg-gray-200 rounded-xl mr-1"
              >
                <Text className="text-center font-medium text-gray-700">
                  Cancelar
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={confirmSignature}
                className="flex-1 py-3 px-4 bg-blue-500 rounded-xl ml-1"
              >
                <Text className="text-center font-medium text-white">
                  Confirmar Assinatura
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Material Modal */}
      <Modal
        visible={showMaterialModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View className="flex-1 bg-white" style={{ paddingTop: insets.top }}>
          {/* Header */}
          <View className="bg-white px-6 py-4 flex-row items-center justify-between border-b border-gray-200">
            <TouchableOpacity
              onPress={closeMaterialModal}
              className="w-10 h-10 bg-gray-200 rounded-full items-center justify-center"
            >
              <Ionicons name="close" size={20} color="#374151" />
            </TouchableOpacity>
            <Text className="text-lg font-semibold text-gray-900">
              {materialModalStep === "warehouse" && "Selecionar Almoxarifado"}
              {materialModalStep === "material" && "Selecionar Material"}
              {materialModalStep === "quantity" && "Informar Quantidade"}
            </Text>
            <View className="w-10" />
          </View>

          {/* Content */}
          <View className="flex-1 bg-gray-50">
            {materialModalStep === "warehouse" && (
              <ScrollView
                className="flex-1"
                contentContainerStyle={{ padding: 16 }}
              >
                {isLoadingWarehouses ? (
                  <View className="flex-1 items-center justify-center py-20">
                    <ActivityIndicator size="large" color="#3B82F6" />
                    <Text className="text-gray-600 mt-4">
                      Carregando almoxarifados...
                    </Text>
                  </View>
                ) : !Array.isArray(warehouses) || warehouses.length === 0 ? (
                  <View className="flex-1 items-center justify-center py-20">
                    <Ionicons name="cube-outline" size={48} color="#9CA3AF" />
                    <Text className="text-gray-600 mt-4 text-center">
                      Nenhum almoxarifado encontrado
                    </Text>
                  </View>
                ) : (
                  (warehouses || []).map((warehouse) => (
                    <TouchableOpacity
                      key={warehouse.id}
                      onPress={() => handleSelectWarehouse(warehouse)}
                      className="bg-white rounded-xl p-4 mb-3 border border-gray-200"
                    >
                      <Text className="text-base font-semibold text-gray-900 mb-1">
                        {warehouse.name}
                      </Text>
                      {warehouse.address && (
                        <Text className="text-sm text-gray-600">
                          {warehouse.address}
                        </Text>
                      )}
                    </TouchableOpacity>
                  ))
                )}
              </ScrollView>
            )}

            {materialModalStep === "material" && (
              <ScrollView
                className="flex-1"
                contentContainerStyle={{ padding: 16 }}
              >
                {isLoadingMaterials ? (
                  <View className="flex-1 items-center justify-center py-20">
                    <ActivityIndicator size="large" color="#3B82F6" />
                    <Text className="text-gray-600 mt-4">
                      Carregando materiais...
                    </Text>
                  </View>
                ) : !Array.isArray(materials) || materials.length === 0 ? (
                  <View className="flex-1 items-center justify-center py-20">
                    <Ionicons name="cube-outline" size={48} color="#9CA3AF" />
                    <Text className="text-gray-600 mt-4 text-center">
                      Nenhum material encontrado
                    </Text>
                  </View>
                ) : (
                  (materials || []).map((material) => (
                    <TouchableOpacity
                      key={material.id}
                      onPress={() => handleSelectMaterial(material)}
                      className="bg-white rounded-xl p-4 mb-3 border border-gray-200"
                    >
                      <Text className="text-base font-semibold text-gray-900 mb-1">
                        {material.name}
                      </Text>
                      {material.unit && (
                        <Text className="text-sm text-gray-600">
                          Unidade: {material.unit}
                        </Text>
                      )}
                    </TouchableOpacity>
                  ))
                )}
              </ScrollView>
            )}

            {materialModalStep === "quantity" && (
              <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                className="flex-1"
                keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 0}
              >
                <ScrollView
                  className="flex-1 p-6"
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={{ flexGrow: 1 }}
                >
                  {selectedMaterial && (
                    <View className="bg-white rounded-xl p-4 mb-6 border border-gray-200">
                      <Text className="text-sm text-gray-600 mb-1">
                        Material selecionado:
                      </Text>
                      <Text className="text-base font-semibold text-gray-900">
                        {selectedMaterial.name}
                      </Text>
                      {selectedMaterial.unit && (
                        <Text className="text-sm text-gray-600 mt-1">
                          Unidade: {selectedMaterial.unit}
                        </Text>
                      )}
                    </View>
                  )}

                  <View className="mb-6">
                    <Text className="text-sm font-medium text-gray-700 mb-2">
                      Quantidade *
                    </Text>
                    <TextInput
                      value={materialQuantity}
                      onChangeText={setMaterialQuantity}
                      placeholder="Digite a quantidade"
                      keyboardType="decimal-pad"
                      returnKeyType="done"
                      blurOnSubmit={true}
                      onSubmitEditing={() => {
                        if (
                          materialQuantity &&
                          parseFloat(materialQuantity) > 0
                        ) {
                          handleAddMaterial();
                        }
                      }}
                      className="bg-white rounded-xl p-4 text-gray-900 border border-gray-200"
                      style={{ fontSize: 18 }}
                    />
                    {selectedMaterial?.unit && (
                      <Text className="text-xs text-gray-500 mt-2">
                        Unidade: {selectedMaterial.unit}
                      </Text>
                    )}
                  </View>
                </ScrollView>
              </KeyboardAvoidingView>
            )}
          </View>

          {/* Footer */}
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            keyboardVerticalOffset={0}
          >
            <View
              className="bg-white px-6 py-4 border-t border-gray-200"
              style={{ paddingBottom: Platform.OS === "ios" ? 20 : 16 }}
            >
              <View className="flex-row space-x-3">
                {materialModalStep !== "warehouse" && (
                  <TouchableOpacity
                    onPress={() => {
                      if (materialModalStep === "quantity") {
                        setMaterialModalStep("material");
                        setMaterialQuantity("");
                      } else if (materialModalStep === "material") {
                        setMaterialModalStep("warehouse");
                        setSelectedMaterial(null);
                      }
                    }}
                    className="flex-1 py-3 px-4 bg-gray-200 rounded-xl"
                  >
                    <Text className="text-center font-medium text-gray-700">
                      Voltar
                    </Text>
                  </TouchableOpacity>
                )}
                {materialModalStep === "quantity" ? (
                  <TouchableOpacity
                    onPress={handleAddMaterial}
                    className={`flex-1 py-3 px-4 rounded-xl ${
                      materialQuantity ? "bg-blue-500" : "bg-gray-300"
                    }`}
                    disabled={!materialQuantity}
                  >
                    <Text
                      className={`text-center font-medium ${
                        materialQuantity ? "text-white" : "text-gray-500"
                      }`}
                    >
                      Adicionar Material
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    onPress={closeMaterialModal}
                    className="flex-1 py-3 px-4 bg-gray-200 rounded-xl"
                  >
                    <Text className="text-center font-medium text-gray-700">
                      Cancelar
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Checklist Modal */}
      {user?.accessToken && (
        <ChecklistModal
          visible={showChecklist}
          template={currentChecklist}
          accessToken={user.accessToken}
          serviceBasketId={null}
          orderId={orderId || null}
          onComplete={handleChecklistComplete}
          onCancel={handleChecklistCancel}
          onSkip={
            currentChecklist?.isRequired ? undefined : handleChecklistSkip
          }
        />
      )}

      {/* Checklist Loading Overlay */}
      {isLoadingChecklists && (
        <View className="absolute inset-0 bg-black/50 items-center justify-center">
          <View className="bg-white rounded-2xl p-6 mx-6 items-center">
            <ActivityIndicator size="large" color="#3B82F6" />
            <Text className="text-gray-700 font-medium mt-4">
              Verificando checklists...
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}
