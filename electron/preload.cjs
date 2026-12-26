const { contextBridge, ipcRenderer } = require('electron')

const api = {
  info: () => ipcRenderer.invoke('desktop:info'),
  loadState: () => ipcRenderer.invoke('state:load'),
  saveState: state => ipcRenderer.invoke('state:save', state),
  windowMinimize: () => ipcRenderer.invoke('window:minimize'),
  windowToggleMaximize: () => ipcRenderer.invoke('window:toggleMaximize'),
  windowClose: () => ipcRenderer.invoke('window:close'),
  windowIsMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  windowSetFrame: native => ipcRenderer.invoke('window:setFrame', native),
  windowSetDevTools: enabled => ipcRenderer.invoke('window:setDevTools', enabled),
  windowSetZoom: level => ipcRenderer.invoke('window:setZoom', level),
  windowZoom: () => ipcRenderer.invoke('window:zoom'),
  openExternal: url => ipcRenderer.invoke('app:openExternal', url),
  openDataFolder: () => ipcRenderer.invoke('app:openDataDir'),
  quitApp: () => ipcRenderer.invoke('app:quit'),
  checkUpdate: () => ipcRenderer.invoke('app:checkUpdate'),
  uapiTranslate: payload => ipcRenderer.invoke('uapi:translate', payload),
  uapiAiTranslate: payload => ipcRenderer.invoke('uapi:aiTranslate', payload),
  uapiLanguages: apiKey => ipcRenderer.invoke('uapi:languages', apiKey),
  customTranslate: payload => ipcRenderer.invoke('custom:translate', payload),
  uapiDictionary: payload => ipcRenderer.invoke('uapi:dictionary', payload),
  uapiAudio: payload => ipcRenderer.invoke('uapi:audio', payload),
  googleCatalog: options => ipcRenderer.invoke('google:catalog', options),
  googleInstalled: () => ipcRenderer.invoke('google:installed'),
  googleRoute: payload => ipcRenderer.invoke('google:route', payload),
  googleDownload: pair => ipcRenderer.invoke('google:download', pair),
  googleDelete: pair => ipcRenderer.invoke('google:delete', pair),
  googleClear: () => ipcRenderer.invoke('google:clear'),
  googleOpenFolder: () => ipcRenderer.invoke('google:openFolder'),
  saveTextFile: payload => ipcRenderer.invoke('file:saveText', payload),
  onWindowState: callback => {
    const listener = (_event, state) => callback(state)
    ipcRenderer.on('window:state', listener)
    return () => ipcRenderer.removeListener('window:state', listener)
  },
  onZoomChange: callback => {
    const listener = (_event, level) => callback(level)
    ipcRenderer.on('window:zoom-change', listener)
    return () => ipcRenderer.removeListener('window:zoom-change', listener)
  },
  onGoogleProgress: callback => {
    const listener = (_event, progress) => callback(progress)
    ipcRenderer.on('google:progress', listener)
    return () => ipcRenderer.removeListener('google:progress', listener)
  },
  onMenu: callback => {
    const map = { 'menu:import': 'import', 'menu:export': 'export', 'menu:settings': 'settings' }
    const listener = event => callback(map[event])
    for (const channel of Object.keys(map)) ipcRenderer.on(channel, listener)
    return () => {
      for (const channel of Object.keys(map)) ipcRenderer.removeListener(channel, listener)
    }
  },
}

contextBridge.exposeInMainWorld('desktopAPI', api)
