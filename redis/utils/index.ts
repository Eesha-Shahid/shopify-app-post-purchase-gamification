export const resolveAll = async (promises: Promise<Response>[]) => {
  const responses = await Promise.all(promises);
  return await Promise.all(responses.map((r) => r.json()));
};