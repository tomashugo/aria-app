import { Ionicons } from "@expo/vector-icons";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";
import "./globals.css";

import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { BdiProvider, useBdi } from "@/contexts/BdiContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { storageService } from "@/services/storage-service";

export const unstable_settings = {
  anchor: "(tabs)",
};

function RootLayoutNav() {
  const colorScheme = useColorScheme();
  const { isLoading, isAuthenticated } = useAuth();
  const { hasServiceBasket } = useBdi();
  const segments = useSegments();
  const router = useRouter();

  const checkShiftAndNavigate = useCallback(async () => {
    // CRITICAL: Always check shift status for the current user
    // Don't rely on cached data that might belong to a different user
    const isShiftStarted = await storageService.isShiftStartedToday();

    if (!isShiftStarted) {
      // Verificar se existe service basket em cache para o usuário atual
      const hasBasket = await hasServiceBasket();

      if (!hasBasket) {
        // Não existe service basket, redirecionar para início de turno
        const currentRoute = segments[0];
        if (currentRoute !== "shift-start") {
          router.replace("/shift-start");
        }
      } else {
        // Existe service basket, prosseguir normalmente
        const currentRoute = segments[0];
        if (currentRoute !== "(tabs)") {
          router.replace("/(tabs)");
        }
      }
    } else {
      // Turno já iniciado, prosseguir normalmente
      const currentRoute = segments[0];
      if (currentRoute !== "(tabs)" && currentRoute !== "shift-start") {
        router.replace("/(tabs)");
      }
    }
  }, [hasServiceBasket, segments, router]);

  // Redirecionar baseado no estado de autenticação e turno
  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === "login";

    if (!isAuthenticated && !inAuthGroup) {
      // Redirecionar para login se não autenticado
      router.replace("/login");
    } else if (isAuthenticated) {
      // Checar se precisa iniciar turno
      checkShiftAndNavigate();
    }
  }, [isAuthenticated, isLoading, segments, checkShiftAndNavigate]);

  // Mostrar loading enquanto verifica autenticação
  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <View className="w-20 h-20 bg-blue-500 rounded-full items-center justify-center mb-4">
          <Ionicons name="flash" size={40} color="white" />
        </View>
        <Text className="text-2xl font-bold text-gray-900 mb-4">Aria</Text>
        <ActivityIndicator size="large" color="#3B82F6" />
      </View>
    );
  }

  return (
    <>
      <StatusBar translucent backgroundColor="transparent" style="light" />
      <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen
            name="login"
            options={{
              headerShown: false,
              gestureEnabled: false,
            }}
          />
          <Stack.Screen
            name="shift-start"
            options={{
              headerShown: false,
              gestureEnabled: false,
            }}
          />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="notifications"
            options={{
              headerShown: false,
            }}
          />
          <Stack.Screen
            name="modal"
            options={{ presentation: "modal", title: "Modal" }}
          />
        </Stack>
        <StatusBar style="auto" />
      </ThemeProvider>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <BdiProvider>
          <RootLayoutNav />
        </BdiProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
