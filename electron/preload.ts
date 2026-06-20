import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  oauthStart: () => ipcRenderer.invoke('oauth-start'),
  oauthGetToken: () => ipcRenderer.invoke('oauth-get-token'),
  oauthClearToken: () => ipcRenderer.invoke('oauth-clear-token'),
  openOAuthUrl: (url: string) => ipcRenderer.invoke('oauth-open-url', url)
})
