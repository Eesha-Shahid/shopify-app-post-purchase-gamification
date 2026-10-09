async function fetchWithSessionToken<T = any>(
  appUrl: string,
  path: string,
  sessionToken: string,
  params: Record<string, string | number> = {},
): Promise<T & { status: number }> {
  const query = Object.keys(params).length
    ? `?${new URLSearchParams(params as Record<string, string>).toString()}`
    : "";

  const response = await fetch(`${appUrl}${path}${query}`, {
    headers: {
      Authorization: `Bearer ${sessionToken}`,
    },
  });
  const body = await response.json();
  return { ...body, status: response.status };
}

const getGameDetails = (appUrl: string, sessionToken: string, orderID: number, ) =>
  fetchWithSessionToken(appUrl, "/api/checkout", sessionToken, { orderID });

const getCheckoutProgress = (appUrl: string, sessionToken: string) =>
  fetchWithSessionToken(appUrl, "/api/checkout-progress", sessionToken);

export { fetchWithSessionToken, getGameDetails, getCheckoutProgress };