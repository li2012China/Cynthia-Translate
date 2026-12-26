import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { handleUapiProxy } from './proxy/uapi.mjs'

/** 开发/预览服务挂载同源 UAPI 代理，与 server.mjs 共用一份实现。 */
function uapiProxy(): Plugin {
  const middleware = (req: Parameters<typeof handleUapiProxy>[0], res: Parameters<typeof handleUapiProxy>[1], next: () => void) => {
    if (!(req.url || '').startsWith('/uapi')) return next()
    void handleUapiProxy(req, res)
  }
  return {
    name: 'uapi-dictionary-proxy',
    configureServer(server) { server.middlewares.use(middleware) },
    configurePreviewServer(server) { server.middlewares.use(middleware) },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), uapiProxy()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
})
