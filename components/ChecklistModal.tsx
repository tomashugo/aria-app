import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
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
import {
    checklistService,
    ChecklistTemplate,
    ChecklistTemplateField,
    FieldResponse,
} from "../services/checklist-service";

interface ChecklistModalProps {
  visible: boolean;
  template: ChecklistTemplate | null;
  accessToken: string;
  serviceBasketId: string | null;
  orderId: string | null;
  onComplete: () => void;
  onCancel: () => void;
  onSkip?: () => void;
}

interface FieldValue {
  [fieldId: string]: string;
}

// Boolean Field Component
interface BooleanFieldProps {
  field: ChecklistTemplateField;
  value: string;
  onChange: (value: string) => void;
}

function BooleanField({ field, value, onChange }: BooleanFieldProps) {
  return (
    <View className="bg-gray-50 rounded-xl p-4 mb-4">
      <Text className="text-base font-medium text-gray-900 mb-3">
        {field.label}
      </Text>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center flex-1">
          <TouchableOpacity
            onPress={() => onChange("false")}
            className={`flex-1 py-3 rounded-l-xl border-2 ${
              value === "false"
                ? "bg-red-100 border-red-500"
                : "bg-gray-100 border-gray-200"
            }`}
          >
            <Text
              className={`text-center font-semibold ${
                value === "false" ? "text-red-700" : "text-gray-500"
              }`}
            >
              Não
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => onChange("true")}
            className={`flex-1 py-3 rounded-r-xl border-2 border-l-0 ${
              value === "true"
                ? "bg-green-100 border-green-500"
                : "bg-gray-100 border-gray-200"
            }`}
          >
            <Text
              className={`text-center font-semibold ${
                value === "true" ? "text-green-700" : "text-gray-500"
              }`}
            >
              Sim
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

// List Field Component
interface ListFieldProps {
  field: ChecklistTemplateField;
  value: string;
  onChange: (value: string) => void;
}

function ListField({ field, value, onChange }: ListFieldProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <View className="bg-gray-50 rounded-xl p-4 mb-4">
      <Text className="text-base font-medium text-gray-900 mb-3">
        {field.label}
      </Text>
      <TouchableOpacity
        onPress={() => setIsExpanded(!isExpanded)}
        className="bg-white rounded-xl p-4 border-2 border-gray-200 flex-row items-center justify-between"
      >
        <Text
          className={`text-base ${value ? "text-gray-900" : "text-gray-400"}`}
        >
          {value || "Selecione uma opção"}
        </Text>
        <Ionicons
          name={isExpanded ? "chevron-up" : "chevron-down"}
          size={20}
          color="#9CA3AF"
        />
      </TouchableOpacity>

      {isExpanded && (
        <View className="mt-2 bg-white rounded-xl border border-gray-200 overflow-hidden">
          {field.options.map((option, index) => (
            <TouchableOpacity
              key={option}
              onPress={() => {
                onChange(option);
                setIsExpanded(false);
              }}
              className={`p-4 flex-row items-center justify-between ${
                index < field.options.length - 1 ? "border-b border-gray-100" : ""
              } ${value === option ? "bg-blue-50" : ""}`}
            >
              <Text
                className={`text-base ${
                  value === option ? "text-blue-600 font-semibold" : "text-gray-700"
                }`}
              >
                {option}
              </Text>
              {value === option && (
                <Ionicons name="checkmark" size={20} color="#3B82F6" />
              )}
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

// Text Field Component
interface TextFieldProps {
  field: ChecklistTemplateField;
  value: string;
  onChange: (value: string) => void;
}

function TextField({ field, value, onChange }: TextFieldProps) {
  return (
    <View className="bg-gray-50 rounded-xl p-4 mb-4">
      <Text className="text-base font-medium text-gray-900 mb-3">
        {field.label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="Digite sua resposta..."
        placeholderTextColor="#9CA3AF"
        multiline
        numberOfLines={3}
        className="bg-white rounded-xl p-4 text-gray-900 border-2 border-gray-200 min-h-[100px]"
        textAlignVertical="top"
      />
    </View>
  );
}

export default function ChecklistModal({
  visible,
  template,
  accessToken,
  serviceBasketId,
  orderId,
  onComplete,
  onCancel,
  onSkip,
}: ChecklistModalProps) {
  const insets = useSafeAreaInsets();
  const [values, setValues] = useState<FieldValue>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sort fields by order
  const sortedFields = useMemo(() => {
    if (!template) return [];
    return [...template.fields].sort((a, b) => a.order - b.order);
  }, [template]);

  // Check if all fields are filled
  const isFormComplete = useMemo(() => {
    if (!template) return false;
    return sortedFields.every((field) => {
      const value = values[field.id];
      return value !== undefined && value !== "";
    });
  }, [sortedFields, values]);

  // Handle field change
  const handleFieldChange = useCallback((fieldId: string, value: string) => {
    setValues((prev) => ({
      ...prev,
      [fieldId]: value,
    }));
  }, []);

  // Reset form when modal opens with new template
  React.useEffect(() => {
    if (visible && template) {
      setValues({});
    }
  }, [visible, template?.id]);

  // Handle form submission
  const handleSubmit = async () => {
    console.log("[ChecklistModal] handleSubmit called");
    console.log("[ChecklistModal] serviceBasketId:", serviceBasketId);
    console.log("[ChecklistModal] orderId:", orderId, "type:", typeof orderId);
    
    if (!template || !isFormComplete) {
      Alert.alert("Atenção", "Por favor, preencha todos os campos do checklist.");
      return;
    }

    setIsSubmitting(true);

    try {
      const fieldResponses: FieldResponse[] = sortedFields.map((field) => ({
        checklistTemplateFieldId: field.id,
        value: values[field.id] || "",
      }));

      const payload = {
        checklistTemplateId: template.id,
        serviceBasketId,
        orderId,
        fieldResponses,
      };
      
      console.log("[ChecklistModal] Submitting payload:", JSON.stringify(payload, null, 2));

      await checklistService.submitResponse(accessToken, payload);

      onComplete();
    } catch (error) {
      Alert.alert(
        "Erro",
        error instanceof Error
          ? error.message
          : "Erro ao enviar checklist. Tente novamente."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Render field based on type
  const renderField = (field: ChecklistTemplateField) => {
    const value = values[field.id] || "";

    switch (field.fieldType) {
      case "BOOLEAN":
        return (
          <BooleanField
            key={field.id}
            field={field}
            value={value}
            onChange={(v) => handleFieldChange(field.id, v)}
          />
        );
      case "LIST":
        return (
          <ListField
            key={field.id}
            field={field}
            value={value}
            onChange={(v) => handleFieldChange(field.id, v)}
          />
        );
      case "TEXT":
        return (
          <TextField
            key={field.id}
            field={field}
            value={value}
            onChange={(v) => handleFieldChange(field.id, v)}
          />
        );
      default:
        return null;
    }
  };

  if (!visible || !template) {
    return null;
  }

  return (
    <Modal visible={true} animationType="slide" presentationStyle="pageSheet">
      <View className="flex-1 bg-white" style={{ paddingTop: insets.top }}>
        {/* Header */}
        <View className="bg-white px-6 py-4 flex-row items-center justify-between border-b border-gray-200">
          <TouchableOpacity
            onPress={onCancel}
            disabled={isSubmitting}
            className="w-10 h-10 bg-gray-200 rounded-full items-center justify-center"
          >
            <Ionicons name="close" size={20} color="#374151" />
          </TouchableOpacity>
          <View className="flex-1 items-center">
            <Text className="text-lg font-semibold text-gray-900" numberOfLines={1}>
              {template.name}
            </Text>
            {template.isRequired && (
              <View className="flex-row items-center mt-1">
                <View className="w-2 h-2 bg-red-500 rounded-full mr-1" />
                <Text className="text-xs text-red-600 font-medium">
                  Obrigatório
                </Text>
              </View>
            )}
          </View>
          <View className="w-10" />
        </View>

        {/* Progress indicator */}
        <View className="bg-gray-100 px-6 py-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-gray-600">
              {Object.keys(values).filter((k) => values[k] !== "").length} de{" "}
              {sortedFields.length} campos preenchidos
            </Text>
            <View
              className={`px-3 py-1 rounded-full ${
                isFormComplete ? "bg-green-100" : "bg-yellow-100"
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  isFormComplete ? "text-green-700" : "text-yellow-700"
                }`}
              >
                {isFormComplete ? "Completo" : "Incompleto"}
              </Text>
            </View>
          </View>
          <View className="bg-gray-300 h-2 rounded-full mt-2 overflow-hidden">
            <View
              className="bg-blue-500 h-full rounded-full"
              style={{
                width: `${
                  (Object.keys(values).filter((k) => values[k] !== "").length /
                    sortedFields.length) *
                  100
                }%`,
              }}
            />
          </View>
        </View>

        {/* Form */}
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1"
        >
          <ScrollView
            className="flex-1 px-6 py-4"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {sortedFields.map(renderField)}

            {/* Spacer for keyboard */}
            <View style={{ height: 100 }} />
          </ScrollView>
        </KeyboardAvoidingView>

        {/* Footer */}
        <View
          className="bg-white px-6 py-4 border-t border-gray-200"
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}
        >
          <View className="flex-row space-x-3">
            {/* Skip button - only show if not required */}
            {!template.isRequired && onSkip && (
              <TouchableOpacity
                onPress={onSkip}
                disabled={isSubmitting}
                className="flex-1 py-4 px-4 bg-gray-200 rounded-xl mr-2"
              >
                <Text className="text-center font-semibold text-gray-700">
                  Pular
                </Text>
              </TouchableOpacity>
            )}

            {/* Submit button */}
            <TouchableOpacity
              onPress={handleSubmit}
              disabled={!isFormComplete || isSubmitting}
              className={`flex-1 py-4 px-4 rounded-xl ${
                !template.isRequired && onSkip ? "ml-2" : ""
              } ${
                isFormComplete && !isSubmitting ? "bg-blue-500" : "bg-gray-300"
              }`}
            >
              {isSubmitting ? (
                <View className="flex-row items-center justify-center">
                  <ActivityIndicator size="small" color="white" />
                  <Text className="text-white font-semibold ml-2">
                    Enviando...
                  </Text>
                </View>
              ) : (
                <Text
                  className={`text-center font-semibold ${
                    isFormComplete ? "text-white" : "text-gray-500"
                  }`}
                >
                  Confirmar
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
