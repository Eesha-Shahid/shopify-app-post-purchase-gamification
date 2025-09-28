const getGameDetails = async(appUrl: string, orderID: number, sessionToken: string) => {
  const response = await fetch(`${appUrl}/api/checkout?orderID=${orderID}`, 
    {
      headers: {
        "Authorization": `Bearer ${sessionToken}`,
      },
    }
  );
  return await response.json();
}

export { getGameDetails }