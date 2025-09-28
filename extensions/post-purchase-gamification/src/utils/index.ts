export const extractAppUrl = (api: { extension: { scriptUrl: string } }) => {
  return api.extension.scriptUrl.split("/extensions/")[0];
}