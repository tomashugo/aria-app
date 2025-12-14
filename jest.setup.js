// Mock AsyncStorage
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

// Mock expo-file-system
jest.mock("expo-file-system/legacy", () => ({
  cacheDirectory: "/tmp/cache/",
  writeAsStringAsync: jest.fn(),
  getInfoAsync: jest.fn(() => Promise.resolve({ exists: true })),
  deleteAsync: jest.fn(),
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

// Setup fetch mock
beforeEach(() => {
  fetch.mockClear();
});

// Global test timeout
jest.setTimeout(10000);
