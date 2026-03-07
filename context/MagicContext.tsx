import React, { createContext, useContext, useState, useMemo, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type Mapping = {
  id: string;
  input: string;
  output: string;
};

type MagicContextValue = {
  magicMode: boolean;
  toggleMagicMode: () => Promise<void>;
  mappings: Mapping[];
  addMapping: (input: string, output: string) => void;
  removeMapping: (id: string) => void;
  updateMapping: (id: string, field: 'input' | 'output', value: string) => void;
  checkMapping: (expr: string) => string | null;
  loaded: boolean;
};

const MagicContext = createContext<MagicContextValue | null>(null);

const STORAGE_KEY_MAPPINGS = '@magic_mappings_v1';
const STORAGE_KEY_MODE = '@magic_mode_v1';

export function MagicProvider({ children }: { children: ReactNode }) {
  const [magicMode, setMagicMode] = useState(false);
  const [mappings, setMappings] = useState<Mapping[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const [modeData, mappingsData] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY_MODE),
          AsyncStorage.getItem(STORAGE_KEY_MAPPINGS),
        ]);
        if (modeData !== null) setMagicMode(JSON.parse(modeData));
        if (mappingsData !== null) setMappings(JSON.parse(mappingsData));
      } catch (e) {
        console.error('Failed to load magic state:', e);
      } finally {
        setLoaded(true);
      }
    };
    load();
  }, []);

  const persistMappings = async (next: Mapping[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY_MAPPINGS, JSON.stringify(next));
    } catch (e) {
      console.error('Failed to save mappings:', e);
    }
  };

  const toggleMagicMode = async () => {
    const next = !magicMode;
    setMagicMode(next);
    try {
      await AsyncStorage.setItem(STORAGE_KEY_MODE, JSON.stringify(next));
    } catch {}
  };

  const addMapping = (input: string, output: string) => {
    const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
    const next = [...mappings, { id, input: input.trim(), output: output.trim() }];
    setMappings(next);
    persistMappings(next);
  };

  const removeMapping = (id: string) => {
    const next = mappings.filter(m => m.id !== id);
    setMappings(next);
    persistMappings(next);
  };

  const updateMapping = (id: string, field: 'input' | 'output', value: string) => {
    const next = mappings.map(m => (m.id === id ? { ...m, [field]: value } : m));
    setMappings(next);
    persistMappings(next);
  };

  const checkMapping = (expr: string): string | null => {
    if (!magicMode) return null;
    const normalized = expr.replace(/\s/g, '');
    const match = mappings.find(m => m.input.replace(/\s/g, '') === normalized);
    return match ? match.output : null;
  };

  const value = useMemo(
    () => ({
      magicMode,
      toggleMagicMode,
      mappings,
      addMapping,
      removeMapping,
      updateMapping,
      checkMapping,
      loaded,
    }),
    [magicMode, mappings, loaded]
  );

  return <MagicContext.Provider value={value}>{children}</MagicContext.Provider>;
}

export function useMagic() {
  const ctx = useContext(MagicContext);
  if (!ctx) throw new Error('useMagic must be used within MagicProvider');
  return ctx;
}
