import React, { useState } from 'react';
import { Form, Alert } from 'react-bootstrap';
import { Setting } from '../../../utils/setting';
import { SyncServiceFactory } from '../../../utils/sync-service';
import { browser } from 'wxt/browser';

interface WebDAVSettingsProps {
  setting: Setting;
  onChange: (setting: Setting) => void;
}

export const WebDAVSettings: React.FC<WebDAVSettingsProps> = ({ setting, onChange }) => {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const [tempSettings, setTempSettings] = useState({
    webDAVUrl: setting.webDAVUrl,
    webDAVUsername: setting.webDAVUsername,
    webDAVPassword: setting.webDAVPassword,
    useWebDAV: setting.useWebDAV,
    autoSync: setting.autoSync,
    syncInterval: setting.syncInterval
  });

  // 添加关闭弹窗功能
  const handleClose = () => {
    console.log('尝试关闭弹窗');
    
    // 尝试多种方式关闭窗口
    try {
      // 方法1: 尝试直接关闭窗口
      if (window.close) {
        window.close();
      }
    } catch (err) {
      console.error('直接关闭窗口失败:', err);
    }
    
    try {
      // 方法2: 发送消息给背景脚本关闭
      browser.runtime.sendMessage({ name: 'closeOptionsPage' })
        .catch(err => console.error('发送关闭消息失败:', err));
    } catch (err) {
      console.error('发送关闭消息失败:', err);
    }
  };

  const handleTestConnection = async () => {
    console.log('开始测试连接...');
    try {
      setTesting(true);
      setTestResult(null);

      if (!tempSettings.webDAVUrl || !tempSettings.webDAVUsername || !tempSettings.webDAVPassword) {
        console.log('配置信息不完整');
        setTestResult({
          success: false,
          message: '请填写完整的 WebDAV 配置信息'
        });
        return;
      }

      console.log('配置信息:', {
        url: tempSettings.webDAVUrl,
        username: tempSettings.webDAVUsername,
        passwordLength: tempSettings.webDAVPassword.length
      });

      try {
        // 创建临时设置对象进行测试
        const testSetting = setting.clone();
        testSetting.webDAVUrl = tempSettings.webDAVUrl;
        testSetting.webDAVUsername = tempSettings.webDAVUsername;
        testSetting.webDAVPassword = tempSettings.webDAVPassword;
        testSetting.useWebDAV = true;

        console.log('创建 WebDAV 服务...');
        const service = await SyncServiceFactory.create(testSetting);
        console.log('WebDAV 服务创建成功');

        console.log('开始测试连接...');
        const result = await service.test?.();
        console.log('测试结果:', result);
        
        if (result) {
          setTestResult({
            success: true,
            message: '连接成功！WebDAV 服务器可以正常访问。'
          });
          // 测试成功后不立即保存设置，只标记成功
        } else {
          setTestResult({
            success: false,
            message: '连接失败，请检查配置并查看控制台输出。'
          });
        }
      } catch (error) {
        console.error('服务创建或测试过程中出错:', error);
        throw error;
      }
    } catch (error) {
      console.error('测试连接时发生错误:', error);
      setTestResult({
        success: false,
        message: '连接失败：' + (error instanceof Error ? error.message : String(error))
      });
    } finally {
      console.log('测试连接完成');
      setTesting(false);
    }
  };

  const updateTempSettings = (updates: Partial<typeof tempSettings>) => {
    console.log('更新临时设置:', updates);
    setTempSettings(prev => ({
      ...prev,
      ...updates
    }));
    setTestResult(null);
  };

  // 保存设置并关闭
  const handleSaveSettings = () => {
    console.log('保存设置:', tempSettings);
    const newSetting = setting.clone();
    newSetting.webDAVUrl = tempSettings.webDAVUrl;
    newSetting.webDAVUsername = tempSettings.webDAVUsername;
    newSetting.webDAVPassword = tempSettings.webDAVPassword;
    newSetting.useWebDAV = true;
    newSetting.autoSync = tempSettings.autoSync;
    
    // 确保同步间隔至少为1秒
    newSetting.syncInterval = Math.max(1, tempSettings.syncInterval);
    
    // 保存设置
    onChange(newSetting);
    
    // 明确通知后台脚本更新设置
    try {
      console.log('向后台发送设置更新通知');
      browser.runtime.sendMessage({ 
        name: 'updateSetting', 
        setting: {
          useWebDAV: tempSettings.useWebDAV,
          webDAVUrl: tempSettings.webDAVUrl,
          webDAVUsername: tempSettings.webDAVUsername, 
          webDAVPassword: tempSettings.webDAVPassword,
          autoSync: tempSettings.autoSync,
          syncInterval: Math.max(1, tempSettings.syncInterval) // 确保发送的同步间隔至少为1秒
        }
      }).catch(err => console.error('发送设置更新消息失败:', err));
    } catch (error) {
      console.error('发送设置更新消息时出错:', error);
    }
    
    // 保存后关闭窗口
    handleClose();
  };

  // 不保存设置，直接关闭
  const handleCancel = () => {
    console.log('取消修改，放弃所有更改');
    // 直接关闭窗口，不保存任何更改
    handleClose();
  };

  const handleAutoSyncChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    updateTempSettings({ autoSync: e.target.checked });
    // 不再自动保存设置
  };

  const handleSyncIntervalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value;
    
    // 允许输入框为空，以便用户可以删除最后一个数字
    if (inputValue === '') {
      // 直接将输入值设置为空字符串，让用户可以完全删除内容
      const updatedSettings = { ...tempSettings };
      updatedSettings.syncInterval = undefined as any; // 先将值设为undefined
      setTempSettings(updatedSettings);
      
      // 在界面显示空白，但实际值仍然有效
      e.target.value = '';
      return;
    }
    
    const value = parseInt(inputValue, 10);
    if (!isNaN(value)) {
      // 允许任何数值输入
      console.log(`更新临时同步间隔设置为 ${value} 秒`);
      updateTempSettings({ syncInterval: value });
    }
  };

  return (
    <div className="mt-4">
      <h3>WebDAV 设置</h3>
      <Form.Group className="mb-3">
        <Form.Label>WebDAV 服务器地址</Form.Label>
        <Form.Control
          type="text"
          placeholder="https://your-webdav-server.com/path"
          value={tempSettings.webDAVUrl}
          onChange={(e) => updateTempSettings({ webDAVUrl: e.target.value })}
        />
        <Form.Text className="text-muted">
          请输入完整的 WebDAV 服务器地址，例如：https://dav.jianguoyun.com/dav/
        </Form.Text>
      </Form.Group>

      <Form.Group className="mb-3">
        <Form.Label>用户名</Form.Label>
        <Form.Control
          type="text"
          value={tempSettings.webDAVUsername}
          onChange={(e) => updateTempSettings({ webDAVUsername: e.target.value })}
        />
      </Form.Group>

      <Form.Group className="mb-3">
        <Form.Label>密码</Form.Label>
        <Form.Control
          type="password"
          value={tempSettings.webDAVPassword}
          onChange={(e) => updateTempSettings({ webDAVPassword: e.target.value })}
        />
      </Form.Group>
      
      {/* 测试连接按钮样式优化 */}
      <button
        className="btn btn-secondary action-button mb-4"
        onClick={handleTestConnection}
        disabled={testing || !tempSettings.webDAVUrl || !tempSettings.webDAVUsername || !tempSettings.webDAVPassword}
      >
        {testing ? '测试中...' : '测试连接'}
      </button>

      {testResult && (
        <Alert variant={testResult.success ? 'success' : 'danger'} className="mb-3">
          {testResult.message}
          {!testResult.success && (
            <div className="mt-2 small">
              请打开浏览器开发者工具（F12），切换到 Console 标签查看详细错误信息。
            </div>
          )}
        </Alert>
      )}

      <hr className="my-4" />
      <h4>自动同步设置</h4>
      
      <Form.Group className="mb-3">
        <Form.Check 
          type="checkbox" 
          label="启用自动同步" 
          checked={tempSettings.autoSync}
          onChange={handleAutoSyncChange}
        />
        <Form.Text className="text-muted">
          启用后，浏览器将自动检测远程书签变化并同步
        </Form.Text>
      </Form.Group>

      <Form.Group className="mb-3">
        <Form.Label>同步间隔（秒）</Form.Label>
        <Form.Control
          type="text"
          value={tempSettings.syncInterval}
          onChange={handleSyncIntervalChange}
          disabled={!tempSettings.autoSync}
        />
        <Form.Text className="text-muted">
          浏览器将每隔指定秒数自动检查远程书签变化
        </Form.Text>
      </Form.Group>

      {/* 底部按钮样式优化 */}
      <div className="button-container">
        <button
          className="btn btn-secondary action-button"
          onClick={handleCancel}
        >
          取消
        </button>
        
        <button
          className="btn btn-primary action-button"
          onClick={handleSaveSettings}
        >
          保存
        </button>
      </div>
    </div>
  );
};