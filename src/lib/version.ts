import { desktopAPI } from './desktop'

/** 版本号为纯数字，从仓库发行版 / 标签检查更新。 */
export const APP_VERSION = '1'
export const REPO_URL = 'https://github.com/li2012China/Cynthia-Translate'
export const RELEASES_URL = `${REPO_URL}/releases`

export interface UpdateInfo {
  version: string
  url: string
  updateAvailable: boolean
}

function numeric(value: string): number {
  const matched = String(value).trim().match(/^\d+$/)
  return matched ? Number(matched[0]) : 0
}

function compare(current: string, remote: string): UpdateInfo {
  const latest = numeric(remote)
  return {
    version: remote || APP_VERSION,
    url: RELEASES_URL,
    updateAvailable: latest > numeric(current),
  }
}

interface GithubRelease {
  tag_name?: string
  html_url?: string
}

interface GithubTag {
  name?: string
}

/** 主进程直连 GitHub API，避免渲染进程跨域与速率限制；失败时回退网页请求。 */
export async function checkGithubRelease(): Promise<UpdateInfo> {
  const api = desktopAPI()
  if (api?.checkUpdate) return api.checkUpdate().then(data => compare(APP_VERSION, data.version)).catch(() => fetchUpdate())

  return fetchUpdate()
}

async function fetchUpdate(): Promise<UpdateInfo> {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'Cynthia-Translate' }
  try {
    const response = await fetch(`${REPO_URL.replace('github.com', 'api.github.com/repos')}/releases/latest`, { headers })
    if (response.ok) {
      const data = await response.json() as GithubRelease
      const tag = String(data.tag_name ?? '').match(/^\d+$/)?.[0] ?? ''
      if (tag) return { ...compare(APP_VERSION, tag), url: data.html_url || RELEASES_URL }
    }
  } catch { /* 尝试标签列表 */ }

  const tags = await fetch(`${REPO_URL.replace('github.com', 'api.github.com/repos')}/tags`, { headers })
  if (!tags.ok) throw new Error('无法连接更新仓库')
  const list = await tags.json() as GithubTag[]
  const latest = list.map(item => String(item.name ?? '').match(/^\d+$/)?.[0]).filter(Boolean)[0]
  if (!latest) throw new Error('仓库暂无数字版本发行')
  return compare(APP_VERSION, latest)
}
