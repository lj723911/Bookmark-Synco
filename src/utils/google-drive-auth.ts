export interface GoogleDriveAuthResult {
    success: boolean;
    token?: string;
    userEmail?: string;
    error?: string;
}

export interface GoogleUserInfo {
    email: string;
    name: string;
    picture?: string;
}

export class GoogleDriveAuth {
    private static readonly SCOPES = 'https://www.googleapis.com/auth/drive.file';
    
    /**
     * 启动 Google Drive OAuth2 鉴权流程
     */
    static async authenticate(): Promise<GoogleDriveAuthResult> {
        try {
            console.log('开始 Google Drive OAuth 流程...');
            
            // 检查 chrome.identity 是否可用
            if (!chrome.identity) {
                console.error('chrome.identity API 不可用');
                throw new Error('identity API 不可用，请检查扩展权限');
            }
            
            // 检查 identity 权限
            const manifest = chrome.runtime.getManifest();
            const hasIdentityPerm = manifest.permissions?.includes('identity');
            console.log('manifest identity 权限:', hasIdentityPerm);
            console.log('OAuth2 配置:', manifest.oauth2);
            
            if (!hasIdentityPerm) {
                throw new Error('缺少 identity 权限');
            }
            
            if (!manifest.oauth2 || !manifest.oauth2.client_id) {
                throw new Error('manifest.json 中缺少 oauth2 配置');
            }
            
            console.log('尝试获取 auth token...');
            
            // 使用 chrome.identity API 进行 OAuth2 鉴权
            const token = await new Promise<string>((resolve, reject) => {
                chrome.identity.getAuthToken({ interactive: true }, (token) => {
                    console.log('getAuthToken 回调触发');
                    
                    if (chrome.runtime.lastError) {
                        console.error('OAuth 错误:', chrome.runtime.lastError);
                        reject(new Error(chrome.runtime.lastError.message));
                    } else if (token) {
                        console.log('成功获取 token:', token.substring(0, 20) + '...');
                        resolve(token);
                    } else {
                        console.error('token 为空');
                        reject(new Error('未获取到访问令牌'));
                    }
                });
            });

            console.log('开始获取用户信息...');
            // 获取用户信息
            const userInfo = await this.getUserInfo(token);
            console.log('用户信息:', userInfo);
            
            return {
                success: true,
                token,
                userEmail: userInfo.email
            };
        } catch (error) {
            console.error('OAuth 流程失败:', error);
            return {
                success: false,
                error: error instanceof Error ? error.message : String(error)
            };
        }
    }

    /**
     * 获取用户信息
     */
    static async getUserInfo(token: string): Promise<GoogleUserInfo> {
        const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!response.ok) {
            throw new Error(`获取用户信息失败: ${response.status} ${response.statusText}`);
        }

        const userInfo = await response.json();
        return {
            email: userInfo.email,
            name: userInfo.name,
            picture: userInfo.picture
        };
    }

    /**
     * 撤销访问令牌
     */
    static async revokeToken(token: string): Promise<boolean> {
        try {
            // 先撤销服务端的令牌
            const response = await fetch(`https://oauth2.googleapis.com/revoke?token=${token}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded'
                }
            });

            // 清除本地缓存的令牌
            await new Promise<void>((resolve, reject) => {
                chrome.identity.removeCachedAuthToken({ token }, () => {
                    if (chrome.runtime.lastError) {
                        reject(new Error(chrome.runtime.lastError.message));
                    } else {
                        resolve();
                    }
                });
            });

            return response.ok;
        } catch (error) {
            console.error('撤销令牌失败:', error);
            return false;
        }
    }

    /**
     * 验证令牌是否有效
     */
    static async validateToken(token: string): Promise<boolean> {
        try {
            const response = await fetch(`https://www.googleapis.com/oauth2/v1/tokeninfo?access_token=${token}`);
            return response.ok;
        } catch (error) {
            return false;
        }
    }

    /**
     * 刷新令牌（如果需要）
     */
    static async refreshTokenIfNeeded(currentToken: string): Promise<string> {
        // 检查当前令牌是否有效
        const isValid = await this.validateToken(currentToken);
        
        if (isValid) {
            return currentToken;
        }

        // 如果令牌无效，尝试获取新令牌
        const result = await this.authenticate();
        if (result.success && result.token) {
            return result.token;
        }

        throw new Error('无法刷新访问令牌');
    }
}