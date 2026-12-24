export function useFieldSetter<T>(value: T, onChange: (next: T) => void) {
  return <K extends keyof T>(key: K, v: T[K]) =>
    onChange({ ...value, [key]: v });
}