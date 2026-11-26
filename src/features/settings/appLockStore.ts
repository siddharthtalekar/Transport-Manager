import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';

const PIN_KEY = 'tm_app_pin';
const LOCK_ENABLED_KEY = 'tm_lock_enabled';

interface AppLockState {
  isLocked: boolean;
  isPinSet: boolean;
  lockEnabled: boolean;
  isCheckingLock: boolean;

  /** Called once at startup to load persisted config */
  initialize: () => Promise<void>;
  /** Attempt to unlock with PIN; returns true on success */
  unlockWithPin: (pin: string) => Promise<boolean>;
  /** Attempt biometric unlock; returns true on success */
  unlockWithBiometric: () => Promise<boolean>;
  /** Set a new PIN (replaces existing) */
  setPin: (pin: string) => Promise<void>;
  /** Enable or disable the lock */
  setLockEnabled: (enabled: boolean) => Promise<void>;
  /** Lock the app immediately (called when app goes to background) */
  lock: () => void;
}

export const useAppLockStore = create<AppLockState>((set, get) => ({
  isLocked: true,
  isPinSet: false,
  lockEnabled: false,
  isCheckingLock: true,

  initialize: async () => {
    const pin = await SecureStore.getItemAsync(PIN_KEY);
    const enabledStr = await SecureStore.getItemAsync(LOCK_ENABLED_KEY);
    const isPinSet = pin !== null;
    const lockEnabled = enabledStr === 'true';

    set({
      isPinSet,
      lockEnabled,
      isLocked: lockEnabled && isPinSet,
      isCheckingLock: false,
    });
  },

  unlockWithPin: async (pin: string) => {
    const stored = await SecureStore.getItemAsync(PIN_KEY);
    if (stored === pin) {
      set({ isLocked: false });
      return true;
    }
    return false;
  },

  unlockWithBiometric: async () => {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    if (!hasHardware || !isEnrolled) return false;

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock Transport Manager',
      cancelLabel: 'Use PIN',
      disableDeviceFallback: false,
    });

    if (result.success) {
      set({ isLocked: false });
      return true;
    }
    return false;
  },

  setPin: async (pin: string) => {
    await SecureStore.setItemAsync(PIN_KEY, pin);
    set({ isPinSet: true });
  },

  setLockEnabled: async (enabled: boolean) => {
    await SecureStore.setItemAsync(LOCK_ENABLED_KEY, enabled ? 'true' : 'false');
    set({ lockEnabled: enabled, isLocked: enabled && get().isPinSet });
  },

  lock: () => {
    if (get().lockEnabled && get().isPinSet) {
      set({ isLocked: true });
    }
  },
}));
