
// FIX: Import `Dispatch` and `SetStateAction` to correctly type the hook's return value.
import { useState, useEffect, Dispatch, SetStateAction } from 'react';

// FIX: Update return type to use `Dispatch<SetStateAction<T>>` to resolve "Cannot find namespace 'React'" error.
export function useLocalStorage<T,>(key: string, initialValue: T): [T, Dispatch<SetStateAction<T>>] {
    const getStoredValue = (): T => {
        try {
            const item = window.localStorage.getItem(key);
            return item ? JSON.parse(item) : initialValue;
        } catch (error) {
            console.error(error);
            return initialValue;
        }
    };

    const [storedValue, setStoredValue] = useState<T>(getStoredValue);

    useEffect(() => {
        try {
            const valueToStore =
                typeof storedValue === 'function'
                    ? (storedValue as Function)(storedValue)
                    : storedValue;
            window.localStorage.setItem(key, JSON.stringify(valueToStore));
        } catch (error) {
            console.error(error);
        }
    }, [key, storedValue]);

    return [storedValue, setStoredValue];
}
