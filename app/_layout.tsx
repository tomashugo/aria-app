import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";
import "./globals.css";

import { useColorScheme } from "@/hooks/use-color-scheme";

export const unstable_settings = {
  anchor: "(tabs)",
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <SafeAreaProvider>
      <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="note-detail/[id]"
            options={{
              headerShown: false,
              presentation: "card", // "card" | "modal" | "transparentModal" | "containedModal" | "containedTransparentModal" | "fullScreenModal" | "formSheet"
              animation: "slide_from_right", // "slide_from_right" | "slide_from_left" | "slide_from_bottom" | "fade" | "flip" | "simple_push" | "none"
              gestureEnabled: true, // Habilita gesto de swipe para voltar
              gestureDirection: "horizontal", // "horizontal" | "vertical"
              animationDuration: 300, // Duração da animação em ms
              statusBarStyle: "auto", // "auto" | "inverted" | "light" | "dark"
              statusBarBackgroundColor: "#ffffff", // Cor de fundo da status bar
              statusBarTranslucent: false, // Se a status bar é translúcida
              orientation: "portrait", // "portrait" | "landscape" | "portrait_up" | "portrait_down" | "landscape_left" | "landscape_right" | "default"
              statusBarHidden: false, // Se a status bar está escondida
              headerBackTitleVisible: false, // Se mostra o título do botão voltar
              headerBackTitle: "Voltar", // Título do botão voltar
              headerLeft: () => null, // Componente customizado para o lado esquerdo
              headerRight: () => null, // Componente customizado para o lado direito
              headerTitle: "Detalhes", // Título da tela
              headerTitleAlign: "center", // "left" | "center"
              headerTitleStyle: {
                fontSize: 18,
                fontWeight: "bold",
                color: "#000000"
              },
              headerStyle: {
                backgroundColor: "#ffffff",
                elevation: 0,
                shadowOpacity: 0,
                borderBottomWidth: 0
              },
              headerTintColor: "#007AFF", // Cor dos ícones da header
              headerBackground: () => null, // Componente customizado para fundo da header
              headerShadowVisible: false, // Se mostra sombra na header
              headerTransparent: false, // Se a header é transparente
              headerBlurEffect: "none", // "none" | "light" | "dark" | "regular" | "prominent" | "systemUltraThinMaterial" | "systemThinMaterial" | "systemMaterial" | "systemThickMaterial" | "systemChromeMaterial"
              headerLargeTitle: false, // Se usa título grande (iOS)
              headerLargeTitleStyle: {
                fontSize: 34,
                fontWeight: "bold"
              },
              headerSearchBarOptions: {
                placeholder: "Buscar...",
                hideWhenScrolling: true,
                tintColor: "#007AFF"
              }
            }}
          />
          <Stack.Screen
            name="modal"
            options={{ presentation: "modal", title: "Modal" }}
          />
        </Stack>
        <StatusBar style="auto" />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
