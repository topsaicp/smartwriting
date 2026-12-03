export function isPublicPreview(config,href){
  return config?.mode==='preview'&&new URL(href).pathname.endsWith('/workspace.html');
}
export const previewStorage={database:'scholarflow-public-preview-v1',writing:'scholarflow-public-preview-writing-v1',channel:'scholarflow-public-preview-updates-v1'};
