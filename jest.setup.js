// Mock AsyncStorage
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

// Mock expo-modules-core
jest.mock("expo-modules-core", () => ({
  NativeModulesProxy: {},
  EventEmitter: jest.fn().mockImplementation(() => ({
    addListener: jest.fn(),
    removeListener: jest.fn(),
    removeAllListeners: jest.fn(),
    emit: jest.fn(),
  })),
  requireNativeViewManager: jest.fn(),
  requireNativeModule: jest.fn(() => ({})),
}));

// Mock @expo/vector-icons
jest.mock("@expo/vector-icons", () => ({
  Ionicons: "Ionicons",
  MaterialIcons: "MaterialIcons",
  FontAwesome: "FontAwesome",
  Feather: "Feather",
  AntDesign: "AntDesign",
  Entypo: "Entypo",
  EvilIcons: "EvilIcons",
  FontAwesome5: "FontAwesome5",
  Foundation: "Foundation",
  MaterialCommunityIcons: "MaterialCommunityIcons",
  Octicons: "Octicons",
  SimpleLineIcons: "SimpleLineIcons",
  Zocial: "Zocial",
}));

// Mock expo-font
jest.mock("expo-font", () => ({
  loadAsync: jest.fn().mockResolvedValue(undefined),
  isLoaded: jest.fn().mockReturnValue(true),
  isLoading: jest.fn().mockReturnValue(false),
}));

// Mock expo-file-system
jest.mock("expo-file-system/legacy", () => ({
  documentDirectory: "/mock/documents/",
  cacheDirectory: "/tmp/cache/",
  writeAsStringAsync: jest.fn(),
  getInfoAsync: jest.fn(() => Promise.resolve({ exists: true })),
  makeDirectoryAsync: jest.fn().mockResolvedValue(undefined),
  copyAsync: jest.fn().mockResolvedValue(undefined),
  deleteAsync: jest.fn(),
  readAsStringAsync: jest.fn().mockResolvedValue(""),
}));

// Mock expo-location
jest.mock("expo-location", () => ({
  requestForegroundPermissionsAsync: jest.fn().mockResolvedValue({ status: "granted" }),
  requestBackgroundPermissionsAsync: jest.fn().mockResolvedValue({ status: "granted" }),
  getCurrentPositionAsync: jest.fn().mockResolvedValue({
    coords: { latitude: 0, longitude: 0 },
    timestamp: Date.now(),
  }),
  startLocationUpdatesAsync: jest.fn().mockResolvedValue(undefined),
  stopLocationUpdatesAsync: jest.fn().mockResolvedValue(undefined),
  Accuracy: {
    Balanced: 3,
    High: 4,
    Highest: 5,
    Low: 2,
    Lowest: 1,
  },
}));

// Mock expo-task-manager
jest.mock("expo-task-manager", () => ({
  defineTask: jest.fn(),
  isTaskDefined: jest.fn().mockReturnValue(false),
  isTaskRegisteredAsync: jest.fn().mockResolvedValue(false),
}));

// Mock NetInfo
jest.mock("@react-native-community/netinfo", () => ({
  fetch: jest.fn().mockResolvedValue({
    isConnected: true,
    isInternetReachable: true,
    type: "wifi",
    details: null,
  }),
  addEventListener: jest.fn(() => jest.fn()),
}));

// Mock react-native-safe-area-context
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }) => children,
  SafeAreaView: ({ children }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
}));

// Mock expo-router
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    canGoBack: jest.fn(() => true),
  }),
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  },
}));

// Mock fetch globally
global.fetch = jest.fn();

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

// Mock TurboModuleRegistry
jest.mock("react-native/Libraries/TurboModule/TurboModuleRegistry", () => ({
  getEnforcing: jest.fn((name) => {
    if (name === "DevMenu") {
      return {
        addListener: jest.fn(),
        removeListeners: jest.fn(),
      };
    }
    return {};
  }),
  get: jest.fn((name) => {
    if (name === "DevMenu") {
      return {
        addListener: jest.fn(),
        removeListeners: jest.fn(),
      };
    }
    return null;
  }),
}));

// Mock ReactNativeFeatureFlags
jest.mock(
  "react-native/src/private/featureflags/specs/NativeReactNativeFeatureFlags",
  () => ({
    get: jest.fn(() => false),
  })
);

// Mock NativeDeviceInfo
jest.mock(
  "react-native/src/private/specs_DEPRECATED/modules/NativeDeviceInfo",
  () => ({
    getConstants: jest.fn(() => ({
      Dimensions: {
        window: { width: 375, height: 812 },
        screen: { width: 375, height: 812 },
      },
    })),
  })
);

// Mock NativePlatformConstantsIOS
jest.mock(
  "react-native/src/private/specs_DEPRECATED/modules/NativePlatformConstantsIOS",
  () => ({
    getConstants: jest.fn(() => ({
      isDisableAnimations: false,
    })),
  })
);

// Mock Keyboard module
jest.mock("react-native/Libraries/Components/Keyboard/Keyboard", () => ({
  addListener: jest.fn(),
  removeListener: jest.fn(),
  removeAllListeners: jest.fn(),
}));

// Mock PushNotificationIOS
jest.mock(
  "react-native/Libraries/PushNotificationIOS/PushNotificationIOS",
  () => ({
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    requestPermissions: jest.fn(),
    getInitialNotification: jest.fn(),
  })
);

// Mock NativeSettingsManager
jest.mock(
  "react-native/src/private/specs_DEPRECATED/modules/NativeSettingsManager",
  () => ({
    getConstants: jest.fn(() => ({})),
  })
);

// Mock EventEmitter for Expo modules
jest.mock("events", () => ({
  EventEmitter: jest.fn().mockImplementation(() => ({
    addListener: jest.fn(),
    removeListener: jest.fn(),
    removeAllListeners: jest.fn(),
    emit: jest.fn(),
  })),
}));

// Mock Alert
jest.mock("react-native", () => {
  const RN = jest.requireActual("react-native");
  return {
    ...RN,
    Alert: {
      alert: jest.fn(),
    },
  };
});

// Setup fetch mock and clean spies
beforeEach(() => {
  fetch.mockClear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

// Global test timeout
jest.setTimeout(10000);
