import { ISyncService } from './sync-service';
import { SyncDataInfo } from './models';

export class WebDAVService implements ISyncService {
    private baseUrl: string;
    private username: string;
    private password: string;
    private fileName: string = 'bookmarks.json';

    constructor(url: string, username: string, password: string) {
        console.log('=== 初始化 WebDAV 服务 ===');
        // 确保URL格式正确，添加协议前缀如果缺少的话
        if (url) {
            if (!url.startsWith('http://') && !url.startsWith('https://')) {
                url = 'https://' + url; // 默认使用https
                console.log('URL缺少协议前缀，已自动添加https://');
            }
            this.baseUrl = url.endsWith('/') ? url : url + '/';
        } else {
            this.baseUrl = '';
            console.warn('WebDAV URL为空');
        }
        this.username = username;
        this.password = password;
        console.log('基础 URL:', this.baseUrl);
    }

    private getAuthHeaders(contentType?: string): Headers {
        const headers = new Headers();
        const authString = btoa(`${this.username}:${this.password}`);
        headers.append('Authorization', `Basic ${authString}`);
        headers.append('Accept', '*/*');
        if (contentType) {
            headers.append('Content-Type', contentType);
        }
        return headers;
    }

    private async request(method: string, path: string, body?: string | ArrayBuffer): Promise<Response> {
        // 验证baseUrl是否有效
        if (!this.baseUrl) {
            throw new Error('WebDAV URL未设置，请在设置中配置有效的WebDAV服务器地址');
        }
        
        // 尝试构造URL，并处理可能的错误
        let url: string;
        try {
            url = new URL(path, this.baseUrl).toString();
        } catch (error) {
            console.error('URL构造失败:', error);
            throw new Error(`无效的WebDAV URL: ${this.baseUrl}${path}，请确保WebDAV服务器地址格式正确（包含http://或https://前缀）`);
        }
        const contentType = body instanceof ArrayBuffer ? 'application/octet-stream' : 'application/json';
        const headers = this.getAuthHeaders(contentType);
        
        if (body) {
            const contentLength = body instanceof ArrayBuffer ? body.byteLength : body.length;
            headers.append('Content-Length', contentLength.toString());
        }

        console.log(`\n=== 发送 ${method} 请求 ===`);
        console.log('URL:', url);
        console.log('请求头:', Object.fromEntries(headers.entries()));
        if (body) {
            const contentLength = body instanceof ArrayBuffer ? body.byteLength : body.length;
            console.log('请求体长度:', contentLength);
            if (typeof body === 'string') {
                console.log('请求体内容:', body);
            }
        }
        
        try {
            console.log('开始发送请求...');
            const response = await fetch(url, {
                method: method,
                headers: headers,
                body: body,
                mode: 'cors',
                credentials: 'include'
            });
            console.log('请求已发送，等待响应...');

            console.log('\n=== 收到响应 ===');
            console.log('状态:', response.status, response.statusText);
            console.log('响应头:', Object.fromEntries(response.headers.entries()));

            // 对于 WebDAV，207 是成功的状态码，404 用于文件不存在
            if (!response.ok && response.status !== 207 && response.status !== 404) {
                const errorText = await response.text();
                console.error('响应内容:', errorText);
                throw new Error(`WebDAV 请求失败: ${response.status} ${response.statusText}\n${errorText}`);
            }

            return response;
        } catch (error) {
            console.error('\n=== 请求错误 ===');
            if (error instanceof Error) {
                console.error('错误名称:', error.name);
                console.error('错误信息:', error.message);
                console.error('错误堆栈:', error.stack);
            } else {
                console.error('未知错误:', error);
            }
            throw error;
        }
    }

    async get(): Promise<string | null> {
        try {
            console.log('\n=== 获取文件内容 ===');
            console.log('检查文件:', this.fileName);
            const response = await this.request('GET', this.fileName);
            
            if (response.status === 404) {
                console.log('文件不存在');
                return null;
            }

            const content = await response.text();
            console.log('获取成功，内容长度:', content.length);
            console.log('文件内容:', content);
            return content;
        } catch (error) {
            console.error('获取文件失败:', error);
            throw error;
        }
    }

    async update(data: SyncDataInfo): Promise<void> {
        try {
            console.log('\n=== 更新文件 ===');
            console.log('目标文件:', this.fileName);
            const content = JSON.stringify(data, null, 2); // 使用格式化的 JSON
            console.log('准备上传的内容:', content);

            // 上传文件
            await this.request('PUT', this.fileName, content);
            console.log('文件上传成功');

            // 验证上传
            try {
                const verifyContent = await this.get();
                if (verifyContent) {
                    console.log('文件验证成功，内容已正确保存');
                } else {
                    console.error('文件验证失败：无法读取上传的文件');
                    throw new Error('文件上传后无法验证');
                }
            } catch (error) {
                console.error('文件验证失败:', error);
                throw new Error('文件上传后验证失败');
            }
        } catch (error) {
            console.error('更新文件失败:', error);
            throw error;
        }
    }

    async test(): Promise<boolean> {
        try {
            console.log('\n=== 测试 WebDAV 连接 ===');
            console.log('基础 URL:', this.baseUrl);
            console.log('用户名:', this.username);
            console.log('密码长度:', this.password.length);
            
            // 验证baseUrl是否有效
            if (!this.baseUrl) {
                console.error('WebDAV URL未设置');
                return false;
            }
            
            // 验证URL格式是否正确
            try {
                new URL(this.baseUrl);
            } catch (error) {
                console.error('无效的WebDAV URL格式:', error);
                return false;
            }
            
            // 尝试 PROPFIND 请求
            try {
                console.log('\n--- 尝试 PROPFIND 请求 ---');
                
                const headers = this.getAuthHeaders('application/xml');
                headers.append('Depth', '0');
                
                console.log('请求头:', Object.fromEntries(headers.entries()));

                const propfindBody = `<?xml version="1.0" encoding="utf-8" ?>
                    <propfind xmlns="DAV:">
                        <prop>
                            <resourcetype/>
                        </prop>
                    </propfind>`;
                
                console.log('发送请求到:', this.baseUrl);
                console.log('请求体:', propfindBody);
                
                const response = await fetch(this.baseUrl, {
                    method: 'PROPFIND',
                    headers: headers,
                    body: propfindBody,
                    mode: 'cors',
                    credentials: 'include'
                });

                console.log('收到响应');
                console.log('状态:', response.status, response.statusText);
                console.log('响应头:', Object.fromEntries(response.headers.entries()));

                const responseText = await response.text();
                console.log('响应内容:', responseText);

                // WebDAV 成功状态码可能是 200 或 207
                if (response.ok || response.status === 207) {
                    console.log('连接测试成功');
                    return true;
                }

                console.error('请求失败:', response.status, response.statusText);
                return false;
            } catch (error) {
                console.error('PROPFIND 请求失败:', error);
                if (error instanceof Error) {
                    console.error('错误详情:', {
                        name: error.name,
                        message: error.message,
                        stack: error.stack
                    });
                }
                return false; // 返回失败而不是抛出异常
            }
        } catch (error) {
            console.error('\n=== WebDAV 连接测试失败 ===');
            if (error instanceof Error) {
                console.error('错误名称:', error.name);
                console.error('错误信息:', error.message);
                console.error('错误堆栈:', error.stack);
            } else {
                console.error('未知错误:', error);
            }
            return false; // 返回失败而不是抛出异常
        }
    }
}