import { ISyncService } from './sync-service';
import { SyncDataInfo } from './models';
import { GoogleDriveAuth } from './google-drive-auth';
import { Setting } from './setting';

// 轻量日志开关
const DEBUG = false;
const dlog = (...args: any[]) => { if (DEBUG) console.log('[GoogleDriveService]', ...args); };

/**
 * 使用 Google Drive v3 API 读写一个名为 bookmarks.json 的文件
 * 需要 manifest 已配置 identity 和 oauth2，以及通过 chrome.identity 获得的 access token
 */
export class GoogleDriveService implements ISyncService {
  private token: string;
  private readonly fileName = 'bookmarks.json';

  constructor(token: string) {
    this.token = token;
  }

  // 构造带授权的请求头
  private getAuthHeaders(extra?: Record<string, string>): Headers {
    const headers = new Headers({
      'Authorization': `Bearer ${this.token}`,
    });
    if (extra) {
      Object.entries(extra).forEach(([k, v]) => headers.set(k, v));
    }
    return headers;
  }

  private async request(input: RequestInfo, init?: RequestInit): Promise<Response> {
    const res = await fetch(input, init);
    // 尝试处理 401（token 失效）
    if (res.status === 401) {
      dlog('Token 失效，尝试刷新');
      try {
        const newToken = await GoogleDriveAuth.refreshTokenIfNeeded(this.token);
        if (newToken && newToken !== this.token) {
          this.token = newToken;
          // 持久化新的 token
          try {
            const setting = await Setting.build();
            (setting as any).googleDriveToken = newToken;
            await setting.save();
          } catch (e) {
            console.warn('保存刷新后的 token 失败（忽略）：', e);
          }
          // 重试一次
          const retryRes = await fetch(input, {
            ...init,
            headers: this.getAuthHeaders((init?.headers as any) || undefined) as any
          });
          return retryRes;
        }
      } catch (e) {
        // 刷新失败，继续向下抛出原 401
        dlog('刷新 token 失败：', e);
      }
    }
    return res;
  }

  // 查询是否已存在文件，返回 fileId（若不存在返回 null）
  private async findOrCreateFileId(createIfMissing = false): Promise<string | null> {
    const searchParams = new URLSearchParams({
      q: `name = '${this.fileName.replace(/'/g, "\\'")}' and trashed = false`,
      fields: 'files(id, name)',
      spaces: 'drive',
      pageSize: '10',
    });
    const listUrl = `https://www.googleapis.com/drive/v3/files?${searchParams.toString()}`;
    const res = await this.request(listUrl, {
      method: 'GET',
      headers: this.getAuthHeaders({ 'Accept': 'application/json' })
    });

    if (!res.ok) {
      // 若 404/403 等，按无文件处理
      dlog('files.list 返回非 2xx：', res.status, res.statusText);
    }

    try {
      const data = await res.json();
      const files: Array<{ id: string; name: string }>|undefined = data?.files;
      const fileId = files && files.length > 0 ? files[0].id : null;
      if (fileId || !createIfMissing) return fileId;
    } catch {
      // 忽略解析失败
    }

    if (!createIfMissing) return null;

    // 创建文件（空内容）
    const boundary = '-------314159265358979323846';
    const metadata = { name: this.fileName, mimeType: 'application/json' };
    const body =
      `--${boundary}\r\n`+
      'Content-Type: application/json; charset=UTF-8\r\n\r\n'+
      `${JSON.stringify(metadata)}\r\n`+
      `--${boundary}\r\n`+
      'Content-Type: application/json; charset=UTF-8\r\n\r\n'+
      `${JSON.stringify({})}\r\n`+
      `--${boundary}--`;

    const createRes = await this.request('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
      method: 'POST',
      headers: this.getAuthHeaders({ 'Content-Type': `multipart/related; boundary=${boundary}` }),
      body,
    });

    if (!createRes.ok) {
      const text = await createRes.text().catch(() => '');
      throw new Error(`创建文件失败: ${createRes.status} ${createRes.statusText} ${text}`);
    }

    const created = await createRes.json();
    return created?.id || null;
  }

  async get(): Promise<string | null> {
    try {
      dlog('尝试获取文件内容');
      const fileId = await this.findOrCreateFileId(false);
      if (!fileId) {
        dlog('文件不存在');
        return null;
      }

      const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
      const res = await this.request(url, {
        method: 'GET',
        headers: this.getAuthHeaders()
      });

      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`获取文件失败: ${res.status} ${res.statusText}`);

      const text = await res.text();
      dlog('获取成功，长度:', text.length);
      return text;
    } catch (e) {
      console.error('获取 Google Drive 文件失败:', e);
      throw e;
    }
  }

  async update(data: SyncDataInfo): Promise<void> {
    try {
      dlog('准备更新文件');
      let fileId = await this.findOrCreateFileId(true);
      if (!fileId) throw new Error('无法创建 Google Drive 文件');

      const boundary = '-------314159265358979323846';
      const metadata = { name: this.fileName, mimeType: 'application/json' };
      const content = JSON.stringify(data, null, 2);
      const body =
        `--${boundary}\r\n`+
        'Content-Type: application/json; charset=UTF-8\r\n\r\n'+
        `${JSON.stringify(metadata)}\r\n`+
        `--${boundary}\r\n`+
        'Content-Type: application/json; charset=UTF-8\r\n\r\n'+
        `${content}\r\n`+
        `--${boundary}--`;

      const url = `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=multipart`;
      const res = await this.request(url, {
        method: 'PATCH',
        headers: this.getAuthHeaders({ 'Content-Type': `multipart/related; boundary=${boundary}` }),
        body,
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`上传失败: ${res.status} ${res.statusText} ${text}`);
      }

      // 可选：读取一次验证
      try {
        await this.get();
      } catch (verifyErr) {
        console.warn('上传后验证失败（忽略）：', verifyErr);
      }
    } catch (e) {
      console.error('更新 Google Drive 文件失败:', e);
      throw e;
    }
  }

  async test(): Promise<boolean> {
    try {
      // 简单校验：尝试列出由本应用创建的文件
      const listUrl = 'https://www.googleapis.com/drive/v3/files?pageSize=1&fields=files(id)';
      const res = await this.request(listUrl, { method: 'GET', headers: this.getAuthHeaders() });
      if (res.status === 401) return false;
      return res.ok;
    } catch (e) {
      dlog('测试失败：', e);
      return false;
    }
  }
}