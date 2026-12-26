// 生产运行服务：静态托管 dist/ + 同源转发 UAPI 查词接口
// 用法：npm run build && npm start（可选环境变量 UAPI_KEY / PORT）
import http from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { handleUapiProxy } from './proxy/uapi.mjs'

const root = path.dirname(fileURLToPath(import.meta.url))
const dist = path.join(root, 'dist')
const port = Number(process.env.PORT || 4173)
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

const server = http.createServer(async (req, res) => {
  if ((req.url || '').startsWith('/uapi')) {
    await handleUapiProxy(req, res)
    return
  }
  try {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0])
    const relative = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '')
    const target = path.resolve(dist, relative)
    if (!target.startsWith(dist)) {
      res.writeHead(403).end('Forbidden')
      return
    }
    const info = await stat(target).catch(() => null)
    const filePath = info?.isFile() ? target : path.join(dist, 'index.html')
    const body = await readFile(filePath)
    res.writeHead(200, { 'Content-Type': mime[path.extname(filePath)] || 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not Found')
  }
})

server.listen(port, '127.0.0.1', () => {
  console.log(`Cynthia Translate running at http://127.0.0.1:${port}/`)
})
