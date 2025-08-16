import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { browser } from 'wxt/browser';
import './popup.css';

type ButtonState = 'idle' | 'loading' | 'success' | 'error';

const Popup = () => {
  const [localCount, setLocalCount] = useState(0);
  const [remoteCount, setRemoteCount] = useState(0);
  const [uploadState, setUploadState] = useState<ButtonState>('idle');
  const [downloadState, setDownloadState] = useState<ButtonState>('idle');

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
      browser.runtime.sendMessage({ name: 'getSetting' });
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
    browser.runtime.sendMessage({ name: 'upload' }).then((success) => {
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
    browser.runtime.sendMessage({ name: 'download' }).then((success) => {
      setDownloadState(success ? 'success' : 'error');
      updateCounts();
      setTimeout(() => setDownloadState('idle'), 1000);
    }).catch(() => {
      setDownloadState('error');
      setTimeout(() => setDownloadState('idle'), 1000);
    });
  };

  const handleSetting = () => {
    browser.runtime.sendMessage({ name: 'setting' });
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

  return (
    <div className="popup-container">
      <div className="popup-header">
        <h3>Bookmark Sync</h3>
      </div>
      <div className="popup-content">
        <div className="bookmark-count">
          <div>本地书签：{localCount}</div>
          <div>远程书签：{remoteCount}</div>
        </div>
        <div className="button-group">
          <button 
            className={getButtonClass(uploadState)}
            onClick={handleUpload}
            disabled={uploadState !== 'idle'}
          >
            {getButtonText(uploadState, 'upload')}
          </button>
          <button 
            className={getButtonClass(downloadState)}
            onClick={handleDownload}
            disabled={downloadState !== 'idle'}
          >
            {getButtonText(downloadState, 'download')}
          </button>
          <button className="btn btn-secondary" onClick={handleSetting}>设置</button>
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


