export function log(context: string, message: string, data?: any) {
  if (data !== undefined) {
    console.log(`[${context}] ${message}:`, data);
  } else {
    console.log(`[${context}] ${message}`);
  }
}

export function error(context: string, message?: string, err?: any) {
  if (!message) {
    message = "ERROR";
  }
  if (err !== undefined) {
    const errMsg = err instanceof Error ? err.message : err;
    console.error(`[${context}] ${message}:`, errMsg);
  } else {
    console.error(`[${context}] ${message}`);
  }
}
