import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './popup.css';
import { GoogleDriveAuth } from '../../utils/google-drive-auth';
import { Setting } from '../../utils/setting';

// 使用全局的chrome API
const browser = chrome;

type ButtonState = 'idle' | 'loading' | 'success' | 'error';
type PageState = 'main' | 'settings';

const Popup = () => {
  const [localCount, setLocalCount] = useState(0);
  const [remoteCount, setRemoteCount] = useState(0);
  const [uploadState, setUploadState] = useState<ButtonState>('idle');
  const [downloadState, setDownloadState] = useState<ButtonState>('idle');
  const [currentPage, setCurrentPage] = useState<PageState>('main');
  const [setting, setSetting] = useState<Setting | null>(null);

  // 获取本地书签数量
  const updateLocalCount = async () => {
    const bookmarks = await browser.bookmarks.getTree();
    let count = 0;
    const countBookmarks = (node: any) => {
      if (node.url) {
        count++;
      }
      if (node.children) {
        node.children.forEach(countBookmarks);
      }
    };
    bookmarks.forEach(countBookmarks);
    setLocalCount(count);
    await browser.storage.local.set({ localCount: count });
  };

  // 获取远程书签数量
  const updateRemoteCount = async () => {
    try {
      const result = await browser.storage.local.get(['remoteCount']);
      setRemoteCount(Number(result.remoteCount) || 0);
      // 同时触发后台更新远程数量
      try {
        await browser.runtime.sendMessage({ name: 'getSetting' });
      } catch (msgError) {
        // 忽略消息发送错误，这通常发生在background script还未完全加载时
        console.log('发送getSetting消息失败，可能background script还未准备好:', msgError);
      }
    } catch (error) {
      console.error('获取远程书签数量失败:', error);
    }
  };

  // 更新所有计数
  const updateCounts = async () => {
    await updateLocalCount();
    await updateRemoteCount();
  };

  useEffect(() => {
    updateCounts();
    
    // 加载设置
    const loadSetting = async () => {
      const loadedSetting = await Setting.build();
      setSetting(loadedSetting);
    };
    loadSetting();
    
    // 添加消息监听器，用于接收后台的计数更新通知
    const messageListener = (message: any) => {
      if (message.name === 'countsUpdated') {
        console.log('收到计数更新通知，刷新UI');
        updateCounts();
      }
    };
    
    // 注册消息监听器
    browser.runtime.onMessage.addListener(messageListener);
    
    // 组件卸载时移除监听器
    return () => {
      browser.runtime.onMessage.removeListener(messageListener);
    };
  }, []);

  const handleUpload = () => {
    setUploadState('loading');
    browser.runtime.sendMessage({ name: 'upload' }).then((success: boolean) => {
      setUploadState(success ? 'success' : 'error');
      updateCounts();
      setTimeout(() => setUploadState('idle'), 1000);
    }).catch(() => {
      setUploadState('error');
      setTimeout(() => setUploadState('idle'), 1000);
    });
  };

  const handleDownload = () => {
    setDownloadState('loading');
    browser.runtime.sendMessage({ name: 'download' }).then((success: boolean) => {
      setDownloadState(success ? 'success' : 'error');
      updateCounts();
      setTimeout(() => setDownloadState('idle'), 1000);
    }).catch(() => {
      setDownloadState('error');
      setTimeout(() => setDownloadState('idle'), 1000);
    });
  };

  const handleSetting = () => {
    setCurrentPage('settings');
  };

  const handleBackToMain = () => {
    setCurrentPage('main');
  };

  const handleSettingChange = async (newSetting: Setting) => {
    await newSetting.save();
    setSetting(newSetting);
  };

  const getButtonClass = (state: ButtonState) => {
    const baseClass = 'btn btn-primary';
    switch (state) {
      case 'loading':
        return `${baseClass} btn-loading`;
      case 'success':
        return `${baseClass} btn-success`;
      case 'error':
        return `${baseClass} btn-error`;
      default:
        return baseClass;
    }
  };

  const getButtonText = (state: ButtonState, type: 'upload' | 'download') => {
    switch (state) {
      case 'loading':
        return '';
      case 'success':
        return '成功';
      case 'error':
        return '失败';
      default:
        return type === 'upload' ? '上传' : '下载';
    }
  };

  // 设置页面组件
  const SettingsPage = () => {
    const [tempSettings, setTempSettings] = useState({
      storageProvider: setting?.storageProvider || 'webdav',
      webDAVUrl: setting?.webDAVUrl || '',
      webDAVUsername: setting?.webDAVUsername || '',
      webDAVPassword: setting?.webDAVPassword || '',
      useWebDAV: setting?.useWebDAV || false,
      autoSync: setting?.autoSync || false,
      syncInterval: setting?.syncInterval || 1
    });
    const [testing, setTesting] = useState(false);
    const [testResult, setTestResult] = useState<{
      success: boolean;
      message: string;
    } | null>(null);
    // Google Drive 鉴权状态
    const [authLoading, setAuthLoading] = useState(false);
    const [authError, setAuthError] = useState<string | null>(null);
    const authorizedEmail = setting?.googleDriveUserEmail || '';

    const updateTempSettings = (updates: Partial<typeof tempSettings>) => {
      setTempSettings(prev => ({ ...prev, ...updates }));
      setTestResult(null);
    };

    // 触发 Google OAuth2 登录
    const handleGoogleAuth = async () => {
      try {
        console.log('[Popup] 点击授权按钮');
        setAuthLoading(true);
        setAuthError(null);
        const res = await GoogleDriveAuth.authenticate();
        console.log('[Popup] 鉴权结果:', res);
        if (res.success && res.token && res.userEmail && setting) {
          const newSetting = setting.clone();
          (newSetting as any).storageProvider = 'googledrive';
          newSetting.useWebDAV = false;
          (newSetting as any).googleDriveToken = res.token;
          (newSetting as any).googleDriveUserEmail = res.userEmail;
          await handleSettingChange(newSetting);
          const updated = await Setting.build();
          setSetting(updated);
        } else {
          const errMsg = res.error || '授权失败（未知原因）';
          console.error('[Popup] 授权失败:', errMsg);
          throw new Error(errMsg);
        }
      } catch (e) {
        console.error('[Popup] 授权异常:', e);
        setAuthError(e instanceof Error ? e.message : String(e));
      } finally {
        setAuthLoading(false);
      }
    };

    // 撤销授权
    const handleGoogleRevoke = async () => {
      if (!setting) return;
      try {
        setAuthLoading(true);
        setAuthError(null);
        const token = (setting as any).googleDriveToken as string;
        if (token) {
          await GoogleDriveAuth.revokeToken(token);
        }
        const newSetting = setting.clone();
        (newSetting as any).googleDriveToken = '';
        (newSetting as any).googleDriveUserEmail = '';
        await handleSettingChange(newSetting);
        const updated = await Setting.build();
        setSetting(updated);
      } catch (e) {
        setAuthError(e instanceof Error ? e.message : String(e));
      } finally {
        setAuthLoading(false);
      }
    };

    const handleTestConnection = async () => {
      try {
        setTesting(true);
        setTestResult(null);

        if (tempSettings.storageProvider === 'webdav') {
          if (!tempSettings.webDAVUrl || !tempSettings.webDAVUsername || !tempSettings.webDAVPassword) {
            setTestResult({
              success: false,
              message: '请填写完整的 WebDAV 配置信息'
            });
            return;
          }
          // 发送测试连接消息给后台
          let result;
          try {
            result = await browser.runtime.sendMessage({
              name: 'testWebDAVConnection',
              config: {
                webDAVUrl: tempSettings.webDAVUrl,
                webDAVUsername: tempSettings.webDAVUsername,
                webDAVPassword: tempSettings.webDAVPassword
              }
            });
          } catch (msgError) {
            throw new Error('无法连接到后台服务，请刷新扩展后重试');
          }
          
          // 兼容两种返回：布尔值 或 { success, message?, error? }
          const resp = result as any;
          const success = typeof resp === 'boolean' ? resp : !!resp?.success;
          const message = typeof resp === 'boolean'
            ? (resp ? '连接成功！WebDAV 服务器可以正常访问。' : '连接失败，请检查配置信息。')
            : (resp.success
                ? (resp.message || '连接成功！WebDAV 服务器可以正常访问。')
                : ('连接失败：' + (resp.error || '请检查配置信息。')));
          
          setTestResult({ success, message });
        } else if (tempSettings.storageProvider === 'googledrive') {
          // 对于 Google Drive，展示当前授权状态
          const ok = !!authorizedEmail;
          setTestResult({ success: ok, message: ok ? `已授权账号：${authorizedEmail}` : '尚未完成授权，请先点击下方按钮进行授权' });
        } else if (tempSettings.storageProvider === 'onecloud') {
          setTestResult({ success: false, message: 'OneCloud 测试暂未实现' });
        }
      } catch (error) {
        setTestResult({
          success: false,
          message: '连接失败：' + (error instanceof Error ? error.message : String(error))
        });
      } finally {
        setTesting(false);
      }
    };

    const handleSave = async () => {
      if (setting) {
        const newSetting = setting.clone();
        // 保存提供商
        (newSetting as any).storageProvider = tempSettings.storageProvider as any;

        // 兼容旧字段：仍然保存 useWebDAV，供旧逻辑使用（可后续移除）
        newSetting.useWebDAV = tempSettings.storageProvider === 'webdav';
        newSetting.webDAVUrl = tempSettings.webDAVUrl;
        newSetting.webDAVUsername = tempSettings.webDAVUsername;
        newSetting.webDAVPassword = tempSettings.webDAVPassword;
        newSetting.autoSync = tempSettings.autoSync;
        newSetting.syncInterval = Math.max(1, tempSettings.syncInterval);
        
        await handleSettingChange(newSetting);
        
        // 通知后台更新设置
        try {
          browser.runtime.sendMessage({ 
            name: 'updateSetting', 
            setting: {
              storageProvider: tempSettings.storageProvider,
              useWebDAV: newSetting.useWebDAV,
              webDAVUrl: newSetting.webDAVUrl,
              webDAVUsername: newSetting.webDAVUsername, 
              webDAVPassword: newSetting.webDAVPassword,
              autoSync: newSetting.autoSync,
              syncInterval: newSetting.syncInterval
            }
          });
        } catch (error) {
          console.error('发送设置更新消息失败:', error);
        }
        
        handleBackToMain();
      }
    };

    return (
      <div className="popup-container">
        <div className="popup-header">
          <button className="btn-back" onClick={handleBackToMain}>← 返回</button>
          <h3>Bookmark Sync 设置</h3>
        </div>
        <div className="popup-content settings-content">
          <div className="settings-section">
            <h4>远程存储设置</h4>
            <div className="form-group">
              <label>提供商:</label>
              <select
                value={tempSettings.storageProvider}
                onChange={(e) => updateTempSettings({ storageProvider: e.target.value as any })}
              >
                <option value="webdav">WebDAV</option>
                <option value="googledrive">Google Drive</option>
                <option value="onecloud">OneCloud</option>
              </select>
            </div>

            {tempSettings.storageProvider === 'webdav' && (
              <div className="provider-section">
                <div className="form-group">
                  <label>WebDAV 服务器地址:</label>
                  <input
                    type="text"
                    value={tempSettings.webDAVUrl}
                    onChange={(e) => updateTempSettings({ webDAVUrl: e.target.value })}
                    placeholder="https://your-webdav-server.com/path"
                  />
                  <small className="form-text">请输入完整的 WebDAV 服务器地址，例如：https://dav.jianguoyun.com/dav/</small>
                </div>
                <div className="form-group">
                  <label>用户名:</label>
                  <input
                    type="text"
                    value={tempSettings.webDAVUsername}
                    onChange={(e) => updateTempSettings({ webDAVUsername: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>密码:</label>
                  <input
                    type="password"
                    value={tempSettings.webDAVPassword}
                    onChange={(e) => updateTempSettings({ webDAVPassword: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <button
                    className={`btn btn-secondary ${testing ? 'btn-loading' : ''}`}
                    onClick={handleTestConnection}
                    disabled={testing || !tempSettings.webDAVUrl || !tempSettings.webDAVUsername || !tempSettings.webDAVPassword}
                  >
                    {testing ? '测试中...' : '测试连接'}
                  </button>
                </div>
                {testResult && (
                  <div className={`alert ${testResult.success ? 'alert-success' : 'alert-error'}`}>
                    {testResult.message}
                  </div>
                )}
              </div>
            )}

            {tempSettings.storageProvider === 'googledrive' && (
              <div className="provider-section">
                {authorizedEmail ? (
                  <>
                    <div className="form-group">
                      <label>已授权账号:</label>
                      <div>{authorizedEmail}</div>
                    </div>
                    <div className="form-group">
                      <button className={`btn btn-secondary ${authLoading ? 'btn-loading' : ''}`} onClick={handleGoogleRevoke} disabled={authLoading}>
                        {authLoading ? '处理中...' : '取消授权'}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="form-group">
                    <button className={`btn btn-secondary ${authLoading ? 'btn-loading' : ''}`} onClick={handleGoogleAuth} disabled={authLoading}>
                      {authLoading ? '跳转中...' : '授权 Google Drive'}
                    </button>
                    {authError && (
                      <div className="alert alert-error" style={{ marginTop: '8px' }}>{authError}</div>
                    )}
                  </div>
                )}
                {testResult && (
                  <div className={`alert ${testResult.success ? 'alert-success' : 'alert-error'}`}>
                    {testResult.message}
                  </div>
                )}
              </div>
            )}

            {tempSettings.storageProvider === 'onecloud' && (
              <div className="provider-section">
                <div className="alert">OneCloud 配置暂未提供，请等待后续版本。</div>
              </div>
            )}
          </div>
          
          <div className="settings-section">
            <h4>自动同步设置</h4>
            <div className="form-group">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={tempSettings.autoSync}
                  onChange={(e) => updateTempSettings({ autoSync: e.target.checked })}
                />
                <span>启用自动同步</span>
              </label>
              <small className="form-text">启用后，浏览器将自动检测远程书签变化并同步</small>
            </div>
            <div className="form-group">
              <label>同步间隔（分钟）:</label>
              <input
                type="number"
                value={tempSettings.syncInterval}
                onChange={(e) => updateTempSettings({ syncInterval: Math.max(1, Math.floor(parseInt(e.target.value) || 1)) })}
                disabled={!tempSettings.autoSync}
                min="1"
              />
              <small className="form-text">浏览器将每隔指定分钟数自动检查远程书签变化</small>
            </div>
          </div>
          
          <div className="settings-button-group">
            <button className="btn btn-primary" onClick={handleSave}>
              保存设置
            </button>
          </div>
        </div>
      </div>
    );
  };

  // 根据当前页面状态渲染不同内容
  if (currentPage === 'settings') {
    return setting ? <SettingsPage /> : <div className="popup-container"><div className="popup-content">加载中...</div></div>;
  }

  return (
    <div className="popup-container">
      <div className="popup-header">
        <h3>Bookmark Sync</h3>
      </div>
      <div className="popup-content">
        <div className="bookmark-count">
          <div>
            <span>📱 本地书签</span>
            <span className="count-number">{localCount}</span>
          </div>
          <div>
            <span>☁️ 远程书签</span>
            <span className="count-number">{remoteCount}</span>
          </div>
        </div>
        <div className="button-group">
          <button 
            className={getButtonClass(uploadState)}
            onClick={handleUpload}
            disabled={uploadState !== 'idle'}
          >
            <span className="btn-icon">⬆️</span>
            {getButtonText(uploadState, 'upload')}
          </button>
          <button 
            className={getButtonClass(downloadState)}
            onClick={handleDownload}
            disabled={downloadState !== 'idle'}
          >
            <span className="btn-icon">⬇️</span>
            {getButtonText(downloadState, 'download')}
          </button>
          <button className="btn btn-secondary" onClick={handleSetting}>
            <span className="btn-icon">⚙️</span>
            设置
          </button>
        </div>
      </div>
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<Popup />);
}


