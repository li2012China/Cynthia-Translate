// 桌面启动器：清除宿主环境可能存在的 ELECTRON_RUN_AS_NODE，
// 确保 Electron 以 GUI 主进程模式运行（而不是被当成普通 Node 进程）。
const { spawn } = require('node:child_process')
const path = require('node:path')

const electronPath = require('electron')
const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE
delete env.NODE_OPTIONS

const args = process.argv.slice(2)
const child = spawn(electronPath, [path.resolve(__dirname, '..'), ...args], {
  env,
  stdio: 'inherit',
  windowsHide: false,
})
child.on('error', error => {
  console.error('无法启动 Cynthia Translate 桌面应用：', error)
  process.exit(1)
})
child.on('exit', code => process.exit(code ?? 0))
