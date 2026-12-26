const { app, BrowserWindow, dialog, ipcMain, Menu, screen, shell } = require('electron')
const { mkdir, readFile, rename, writeFile } = require('node:fs/promises')
const path = require('node:path')
const uapi = require('./uapi.cjs')
const packs = require('./googlePacks.cjs')

const root = path.resolve(__dirname, '..')
let mainWindow = null
// 开发者模式开关：窗口外观在启动时就要确定，因此从本机状态文件恢复。
let nativeFrame = false
let devToolsEnabled = false
let zoomLevel = 0

function statePath() { return path.join(app.getPath('userData'), 'cynthia-state.json') }
function packsRoot() { return path.join(app.getPath('userData'), 'google-offline-models') }

async function readDevSettings() {
  try {
    const settings = JSON.parse(await readFile(statePath(), 'utf8'))?.settings ?? {}
    nativeFrame = Boolean(settings.nativeFrame)
    devToolsEnabled = Boolean(settings.devTools)
    zoomLevel = Number.isFinite(settings.zoom) ? Math.max(-3, Math.min(3, Number(settings.zoom))) : 0
  } catch { /* 首次启动使用默认无边框窗口 */ }
}

function sendMenu(channel) {
  const wc = mainWindow?.webContents
  if (wc && !wc.isDestroyed()) wc.send(channel)
}

/** 原生窗口模式带一套完整系统菜单；自绘窗口模式完全隐藏原生菜单栏。 */
function applyMenu() {
  if (!nativeFrame) { Menu.setApplicationMenu(null); return }
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: '文件', submenu: [
      { label: '导入原文', accelerator: 'CmdOrCtrl+O', click: () => sendMenu('menu:import') },
      { label: '导出译文', accelerator: 'CmdOrCtrl+E', click: () => sendMenu('menu:export') },
      { type: 'separator' }, { role: 'quit', label: '退出' },
    ] },
    { label: '编辑', submenu: [
      { role: 'undo', label: '撤销' }, { role: 'redo', label: '重做' }, { type: 'separator' },
      { role: 'cut', label: '剪切' }, { role: 'copy', label: '复制' },
      { role: 'paste', label: '粘贴' }, { role: 'selectAll', label: '全选' },
    ] },
    { label: '视图', submenu: [
      { label: '设置', accelerator: 'CmdOrCtrl+,', click: () => sendMenu('menu:settings') },
      { type: 'separator' }, { role: 'reload', label: '重新加载' }, { role: 'forceReload', label: '强制重新加载' },
      { role: 'toggleDevTools', label: '开发人员调试' },
      { role: 'resetZoom', label: '实际大小' }, { role: 'zoomIn', label: '放大' }, { role: 'zoomOut', label: '缩小' },
      { role: 'togglefullscreen', label: '全屏' },
    ] },
  ]))
}

function setZoom(win, level) {
  zoomLevel = Math.max(-3, Math.min(3, Number(level) || 0))
  win.webContents.setZoomLevel(zoomLevel)
  win.webContents.send('window:zoom-change', zoomLevel)
  return zoomLevel
}

/** 无边框窗口没有系统菜单，需手动补齐编辑/视图快捷键，避免输入框内 Ctrl+Z 等失效。 */
function setupShortcuts(win) {
  const wc = win.webContents
  const edits = { z: 'undo', y: 'redo', x: 'cut', c: 'copy', v: 'paste', a: 'selectAll' }
  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return
    const mod = input.control || input.meta
    const key = String(input.key || '').toLowerCase()
    if (mod && !input.alt && !input.shift && edits[key]) {
      event.preventDefault()
      wc[edits[key]]?.()
      return
    }
    if (mod && input.shift && key === 'z') { event.preventDefault(); wc.redo(); return }
    if (mod && !input.shift && key === 'r') { event.preventDefault(); wc.reload(); return }
    if (((mod && input.shift && key === 'i') || key === 'f12') && devToolsEnabled) { event.preventDefault(); wc.toggleDevTools(); return }
    if (key === 'f11') { event.preventDefault(); win.setFullScreen(!win.isFullScreen()); return }
    if (mod && key === '0') { event.preventDefault(); setZoom(win, 0); return }
    if (mod && (key === '=' || key === '+')) { event.preventDefault(); setZoom(win, wc.getZoomLevel() + 0.5); return }
    if (mod && key === '-') { event.preventDefault(); setZoom(win, wc.getZoomLevel() - 0.5); return }
    if (mod && key === 'o') { event.preventDefault(); wc.send('menu:import'); return }
    if (mod && key === ',') { event.preventDefault(); wc.send('menu:settings'); return }
  })
}

function createWindow() {
  // 按屏幕工作区比例取一个合适的初始尺寸，避免高分屏上窗口过小或内容溢出。
  const work = screen.getPrimaryDisplay().workAreaSize
  const width = Math.min(Math.max(1080, Math.round(work.width * 0.72)), 1800, work.width - 24)
  const height = Math.min(Math.max(680, Math.round(work.height * 0.8)), 1120, work.height - 40)

  mainWindow = new BrowserWindow({
    width,
    height,
    minWidth: 1024,
    minHeight: 640,
    center: true,
    frame: nativeFrame,
    title: 'Cynthia Translate',
    icon: path.join(__dirname, '..', 'assets', 'icon.ico'),
    backgroundColor: '#e9eeff',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  })
  mainWindow.once('ready-to-show', () => mainWindow?.show())
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  setupShortcuts(mainWindow)
  applyMenu()
  mainWindow.once('dom-ready', () => {
    if (!mainWindow?.webContents.isDestroyed()) {
      mainWindow?.webContents.setZoomLevel(zoomLevel)
      if (devToolsEnabled) mainWindow?.webContents.openDevTools({ mode: 'detach' })
    }
  })
  const notifyState = () => {
    if (!mainWindow?.webContents.isDestroyed()) {
      mainWindow?.webContents.send('window:state', { maximized: Boolean(mainWindow?.isMaximized()) })
    }
  }
  mainWindow.on('maximize', notifyState)
  mainWindow.on('unmaximize', notifyState)
  mainWindow.on('enter-full-screen', notifyState)
  mainWindow.on('leave-full-screen', notifyState)

  if (process.env.CYNTHIA_DEV === '1') void mainWindow.loadURL('http://127.0.0.1:5173/')
  else void mainWindow.loadFile(path.join(root, 'dist', 'index.html'))
  mainWindow.on('closed', () => { mainWindow = null })
}

function registerIpc() {
  ipcMain.handle('desktop:info', () => ({
    isPackaged: app.isPackaged,
    version: app.getVersion(),
    platform: process.platform,
    dataDir: app.getPath('userData'),
    packsDir: packsRoot(),
  }))

  ipcMain.handle('window:minimize', () => { mainWindow?.minimize(); return true })
  ipcMain.handle('window:toggleMaximize', () => {
    if (!mainWindow) return false
    if (mainWindow.isMaximized()) mainWindow.unmaximize()
    else mainWindow.maximize()
    return mainWindow.isMaximized()
  })
  ipcMain.handle('window:close', () => { mainWindow?.close(); return true })
  ipcMain.handle('window:isMaximized', () => Boolean(mainWindow?.isMaximized()))

  // frame 不可在窗口创建后修改，切换原生窗口需要重建窗口；先留出防抖落盘时间。
  ipcMain.handle('window:setFrame', async (_event, enabled) => {
    nativeFrame = Boolean(enabled)
    await new Promise(resolve => setTimeout(resolve, 360))
    const old = mainWindow
    old?.removeAllListeners('closed')
    createWindow()
    old?.close()
    return nativeFrame
  })
  ipcMain.handle('window:setDevTools', (_event, enabled) => {
    devToolsEnabled = Boolean(enabled)
    const wc = mainWindow?.webContents
    if (!wc || wc.isDestroyed()) return devToolsEnabled
    if (devToolsEnabled) wc.openDevTools({ mode: 'detach' })
    else wc.closeDevTools()
    return devToolsEnabled
  })
  ipcMain.handle('window:setZoom', (_event, level) => mainWindow ? setZoom(mainWindow, level) : zoomLevel)
  ipcMain.handle('window:zoom', () => mainWindow?.webContents.getZoomLevel() ?? zoomLevel)
  ipcMain.handle('app:openExternal', async (_event, url) => {
    if (!/^https?:\/\//i.test(String(url))) return false
    await shell.openExternal(String(url))
    return true
  })

  ipcMain.handle('app:openDataDir', () => shell.openPath(app.getPath('userData')))
  ipcMain.handle('app:quit', () => { app.quit(); return true })

  // 从仓库发行版检查更新；版本号全部为纯数字。
  ipcMain.handle('app:checkUpdate', async () => {
    const repo = 'li2012China/Cynthia-Translate'
    const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'Cynthia-Translate' }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 9000)
    try {
      const latest = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers, signal: controller.signal })
      if (latest.ok) {
        const data = await latest.json()
        const tag = String(data?.tag_name ?? '').match(/^\d+$/)?.[0]
        if (tag) return { version: tag, url: String(data?.html_url || `https://github.com/${repo}/releases`) }
      }
      const tags = await fetch(`https://api.github.com/repos/${repo}/tags`, { headers, signal: controller.signal })
      if (!tags.ok) throw new Error(`HTTP ${tags.status}`)
      const list = await tags.json()
      const version = (Array.isArray(list) ? list : [])
        .map(item => String(item?.name ?? '').match(/^\d+$/)?.[0])
        .find(Boolean)
      if (!version) throw new Error('仓库暂无数字版本发行')
      return { version, url: `https://github.com/${repo}/releases` }
    } finally {
      clearTimeout(timer)
    }
  })

  ipcMain.handle('state:load', async () => {
    try { return JSON.parse(await readFile(statePath(), 'utf8')) }
    catch { return null }
  })

  ipcMain.handle('state:save', async (_event, state) => {
    await mkdir(app.getPath('userData'), { recursive: true })
    const tmp = `${statePath()}.tmp`
    await writeFile(tmp, JSON.stringify(state), 'utf8')
    await rename(tmp, statePath())
    return true
  })

  ipcMain.handle('uapi:translate', async (_event, payload) => {
    const text = String(payload?.text ?? '')
    if (text.length > 3000) throw new Error('标准翻译单次最多 3000 字符')
    return uapi.translateTextUapi({ text, toLang: String(payload?.toLang || 'zh'), apiKey: String(payload?.apiKey || '') })
  })

  ipcMain.handle('uapi:aiTranslate', async (_event, payload) => {
    const text = String(payload?.text ?? '')
    if (text.length > 10000) throw new Error('AI 翻译单次最多 10000 字符')
    return uapi.aiTranslateUapi({
      text,
      targetLang: String(payload?.targetLang || 'zh'),
      sourceLang: payload?.sourceLang || 'auto',
      style: payload?.style || undefined,
      context: payload?.context || undefined,
      preserveFormat: payload?.preserveFormat ?? true,
      apiKey: String(payload?.apiKey || ''),
    })
  })

  ipcMain.handle('uapi:languages', async (_event, apiKey) => uapi.fetchAiTranslateConfig(String(apiKey || '')))

  /** 自定义 OpenAI 兼容接口由主进程发出，避免本地模型服务的跨域问题 */
  ipcMain.handle('custom:translate', async (_event, payload) => {
    const base = String(payload?.baseUrl || '').trim().replace(/\/+$/, '')
    if (!base) throw new Error('请在设置中填写兼容 OpenAI 的接口地址')
    const model = String(payload?.model || '').trim()
    if (!model) throw new Error('请在设置中填写模型名称')
    const url = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`
    const headers = { 'Content-Type': 'application/json' }
    const key = String(payload?.apiKey || '').trim()
    if (key) headers.Authorization = key.startsWith('Bearer ') ? key : `Bearer ${key}`
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 60000)
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          temperature: 0.2,
          messages: [
            { role: 'system', content: String(payload?.system || '') },
            { role: 'user', content: String(payload?.text || '') },
          ],
        }),
        signal: controller.signal,
      })
      const text = await response.text()
      if (!response.ok) throw new Error(`模型接口返回 ${response.status}${text ? `：${text.slice(0, 160)}` : ''}`)
      const data = JSON.parse(text)
      if (data?.error?.message) throw new Error(data.error.message)
      const content = data?.choices?.[0]?.message?.content
      if (typeof content !== 'string' || !content.trim()) throw new Error('模型接口未返回译文')
      return content.trim()
    } finally {
      clearTimeout(timer)
    }
  })

  ipcMain.handle('uapi:dictionary', async (_event, payload) => {
    const result = await uapi.lookupWordUapi({
      word: String(payload?.word || ''),
      lang: String(payload?.lang || 'en'),
      apiKey: String(payload?.apiKey || ''),
    })
    return { status: result.status, ok: result.ok, data: result.data, contentType: result.contentType }
  })

  ipcMain.handle('uapi:audio', async (_event, payload) => uapi.fetchAudioUapi({
    audioPath: String(payload?.audioPath || ''),
    apiKey: String(payload?.apiKey || ''),
  }))

  ipcMain.handle('google:catalog', async (_event, options) => packs.getGoogleCatalog(options || {}))
  ipcMain.handle('google:installed', async () => packs.listInstalledPacks())
  ipcMain.handle('google:route', async (_event, payload) => packs.resolveOfflineRoute(payload?.source, payload?.target))
  ipcMain.handle('google:download', async (event, pair) => {
    const send = progress => { if (!event.sender.isDestroyed()) event.sender.send('google:progress', progress) }
    return packs.downloadGooglePack(String(pair || ''), send)
  })
  ipcMain.handle('google:delete', async (_event, pair) => packs.deleteGooglePack(String(pair || '')))
  ipcMain.handle('google:clear', async () => packs.clearGooglePacks())
  ipcMain.handle('google:openFolder', async () => {
    await mkdir(packsRoot(), { recursive: true })
    return shell.openPath(packsRoot())
  })

  ipcMain.handle('file:saveText', async (_event, payload) => {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: '导出译文',
      defaultPath: String(payload?.filename || 'translation.txt'),
      filters: [
        { name: '文本文件', extensions: ['txt', 'md'] },
        { name: '字幕与歌词', extensions: ['srt', 'ass', 'vtt', 'lrc'] },
        { name: '全部文件', extensions: ['*'] },
      ],
    })
    if (result.canceled || !result.filePath) return false
    await writeFile(result.filePath, String(payload?.content ?? ''), 'utf8')
    return result.filePath
  })
}

app.setName('Cynthia Translate')
if (process.platform === 'win32') app.setAppUserModelId('com.cynthia.translate')

app.whenReady().then(async () => {
  await readDevSettings()
  // 默认完全自绘标题栏并隐藏原生菜单栏；开发者模式可切回 Windows 原生窗口。
  applyMenu()
  packs.initGooglePacks(packsRoot())
  registerIpc()
  createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
