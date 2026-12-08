import {
  Dispatch,
  SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useDebounceCallback } from "./useDebounceCallback";

type BaseConfig = {
  delay?: number;
};

export function useAutoSave<T extends Record<string, any>, K extends keyof T>(
  initialData: T,
  onSave: (data: Omit<T, K>) => Promise<void> | void,
  config: BaseConfig & { exclude: readonly K[] }
): [T, Dispatch<SetStateAction<T>>, boolean];

export function useAutoSave<T extends Record<string, any>>(
  initialData: T,
  onSave: (data: T) => Promise<void> | void,
  config?: BaseConfig
): [T, Dispatch<SetStateAction<T>>, boolean];

export function useAutoSave<T extends Record<string, any>, K extends keyof T>(
  initialData: T,
  onSave: (data: T | Omit<T, K>) => Promise<void> | void,
  config: BaseConfig & { exclude?: readonly K[] } = {}
): [T, Dispatch<SetStateAction<T>>, boolean] {
  const { delay = 800, exclude = [] } = config;

  const [state, setState] = useState<T>(initialData);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const initialRender = useRef<boolean>(true);

  const onSaveRef = useRef(onSave);
  const excludeRef = useRef(exclude);
  const latestStateRef = useRef<T>(state);

  const lastSavedStateRef = useRef<string>(
    JSON.stringify(getCleanPayload(initialData, exclude))
  );

  useEffect(() => {
    onSaveRef.current = onSave;
    excludeRef.current = exclude;
  }, [onSave, exclude]);

  useEffect(() => {
    latestStateRef.current = state;
  }, [state]);

  const handleSave = useCallback(async (dataToSave: T) => {
    const payload = getCleanPayload(dataToSave, excludeRef.current);
    const payloadString = JSON.stringify(payload);

    if (payloadString === lastSavedStateRef.current) {
      return;
    }

    setIsSaving(true);
    try {
      await onSaveRef.current(payload as Omit<T, K>);
      lastSavedStateRef.current = payloadString;
    } catch (error) {
      console.error("Auto-save failed:", error);
    } finally {
      setIsSaving(false);
    }
  }, []);

  const debouncedSave = useDebounceCallback(handleSave, delay);

  useEffect(() => {
    if (initialRender.current) {
      initialRender.current = false;
      return;
    }
    debouncedSave(state);
  }, [state, debouncedSave]);

  // Flush any pending unsaved changes when drawer closes or unmounts
  useEffect(() => {
    return () => {
      debouncedSave.cancel();
      const payload = getCleanPayload(latestStateRef.current, excludeRef.current);
      const payloadString = JSON.stringify(payload);
      if (payloadString !== lastSavedStateRef.current) {
        lastSavedStateRef.current = payloadString;
        void onSaveRef.current(payload as Omit<T, K>);
      }
    };
  }, [debouncedSave]);

  return [state, setState, isSaving] as const;
}

function getCleanPayload<T, K extends keyof T>(
  data: T,
  keys: readonly K[]
): Omit<T, K> {
  const payload: any = { ...data };
  keys.forEach((key) => {
    delete payload[key];
  });
  return payload;
}
