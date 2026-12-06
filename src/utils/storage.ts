import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const memoryStore = new Map<string, string>();

function webGetItem(key: string): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(key);
    }
  } catch {
    // SSR or blocked storage
  }
  return memoryStore.get(key) ?? null;
}

function webSetItem(key: string, value: string) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
      return;
    }
  } catch {
    // SSR or blocked storage
  }
  memoryStore.set(key, value);
}

function webRemoveItem(key: string) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
      return;
    }
  } catch {
    // SSR or blocked storage
  }
  memoryStore.delete(key);
}

export const authStorage = {
  getItem: async (key: string) => {
    if (Platform.OS === 'web') return webGetItem(key);
    return SecureStore.getItemAsync(key);
  },
  setItem: async (key: string, value: string) => {
    if (Platform.OS === 'web') {
      webSetItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value);
  },
  removeItem: async (key: string) => {
    if (Platform.OS === 'web') {
      webRemoveItem(key);
      return;
    }
    await SecureStore.deleteItemAsync(key);
  },
};
