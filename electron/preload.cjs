const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('churchflowDesktop', {
  isDesktop: true,
  platform: process.platform,
  version: '2.0.0',
  getDisplays: () => ipcRenderer.invoke('churchflow:get-displays'),
  openProjector: (displayId) => ipcRenderer.invoke('churchflow:open-projector', displayId),
  closeProjector: () => ipcRenderer.invoke('churchflow:close-projector'),
  openStage: (displayId) => ipcRenderer.invoke('churchflow:open-stage', displayId),
  closeStage: () => ipcRenderer.invoke('churchflow:close-stage'),
  sendLiveState: (state) => ipcRenderer.send('churchflow:send-live-state', state),
  onLiveState: (cb) => {
    const listener = (_ev, state) => cb(state);
    ipcRenderer.on('churchflow:live-state', listener);
    return () => ipcRenderer.removeListener('churchflow:live-state', listener);
  },
  getAiStatus: () => ipcRenderer.invoke('churchflow:get-ai-status'),
  saveAiConfig: (cfg) => ipcRenderer.invoke('churchflow:save-ai-config', cfg),
  getDeepgramToken: () => ipcRenderer.invoke('churchflow:deepgram-token'),
  analyzeSemantic: (payload) => ipcRenderer.invoke('churchflow:analyze-semantic', payload),
  getSystemAudioSources: () => ipcRenderer.invoke('churchflow:get-system-audio-sources'),
});
