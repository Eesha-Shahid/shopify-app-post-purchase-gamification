// Every log entry is printed on a single line so log search and log drains treat it as one event.
// Objects are written as compact JSON; console.log would otherwise spread them over many lines.
function formatData(data: unknown): string {
  if (typeof data === "string") return data;
  if (data instanceof Error) return data.message;

  const seen = new WeakSet<object>();
  try {
    return (
      JSON.stringify(data, (_key, value) => {
        if (typeof value === "bigint") return value.toString();
        if (value instanceof Error) return { name: value.name, message: value.message };
        if (typeof value === "object" && value !== null) {
          if (seen.has(value)) return "[Circular]";
          seen.add(value);
        }
        return value;
      }) ?? String(data)
    );
  } catch {
    return String(data);
  }
}

export function log(context: string, message: string, data?: any) {
  if (data !== undefined) {
    console.log(`[${context}] ${message}: ${formatData(data)}`);
  } else {
    console.log(`[${context}] ${message}`);
  }
}

export function error(context: string, message?: string, err?: any) {
  if (!message) {
    message = "ERROR";
  }
  if (err !== undefined) {
    console.error(`[${context}] ${message}: ${formatData(err)}`);
  } else {
    console.error(`[${context}] ${message}`);
  }
}
