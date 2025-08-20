export default defineBackground(() => {
  // Service Worker 环境下使用 chrome.alarms 替代 setTimeout
  const SYNC_ALARM_NAME = 'bookmark-sync-alarm';
  
  // 当前操作类型
  let curOperType = OperType.NONE;
  
  // 初始化
  console.log('Background script 启动');
  
  // 设置图标
  browser.action.setIcon({ path: iconLogo });
  try {
    // 初始化徽标：背景色为红色，默认不显示文本
    browser.action.setBadgeText({ text: '' });
    browser.action.setBadgeBackgroundColor({ color: '#ff3b30' });
  } catch (e) {
    console.warn('初始化徽标失败:', e);
  }
  
  // 初始化本地和远程计数
  refreshLocalCount().catch((error: any) => {
    console.error('初始化本地计数失败:', error);
  });
  
  // 初始化自动同步
  initAutoSync().catch((error: any) => {
    console.error('初始化自动同步失败:', error);
    // 如果初始化失败，尝试在5秒后重试
    setTimeout(() => {
      initAutoSync().catch((retryError: any) => {
        console.error('重新初始化自动同步失败:', retryError);
      });
    }, 5000);
  });
  
  // 监听存储变化，重新初始化自动同步
  browser.storage.onChanged.addListener((changes: any, area: any) => {
    if (area === 'local') {
      // 检查是否有自动同步相关或提供商配置的变化
      const needReinit = !!(
        changes.autoSync ||
        changes.syncInterval ||
        changes.storageProvider ||
        changes.googleDriveToken ||
        changes.googleDriveUserEmail ||
        changes.webDAVUrl ||
        changes.webDAVUsername ||
        changes.webDAVPassword
      );

      if (needReinit) {
        try {
          const changedKeys = Object.keys(changes || {});
          console.log('检测到设置变化，重新初始化自动同步。变更项:', changedKeys);
        } catch {}
        initAutoSync().catch((error: any) => {
          console.error('重新初始化自动同步失败:', error);
        });
      }
      
      // 计数变化时，同步徽标状态
      if (changes.localCount || changes.remoteCount) {
        reconcileBadge();
      }
    }
  });
  
  // 监听 chrome.alarms 事件
  chrome.alarms.onAlarm.addListener((alarm: chrome.alarms.Alarm) => {
    if (alarm.name === SYNC_ALARM_NAME) {
      console.log(`执行定时同步检查，当前时间: ${new Date().toLocaleTimeString()}`);
      
      // 记录定时器触发状态到存储
      browser.storage.local.set({ lastSyncTimerFired: Date.now() })
        .catch((e: any) => console.error('记录定时器触发时间失败:', e));
        
      // 执行同步检查
      checkRemoteChanges().catch((error: any) => {
        console.error('定时同步检查失败:', error);
      });
    }
  });
  
  // 初始化自动同步
  async function initAutoSync() {
    try {
      console.log(`[${new Date().toLocaleString()}] 初始化自动同步设置`);
      
      const setting = await Setting.build();
      console.log(`[调试] 当前设置 - autoSync: ${setting.autoSync}, syncInterval: ${setting.syncInterval}`);
      
      // 新增：使用新的通用提供商配置检查方法
      const hasProviderConfig = setting.hasCompleteProviderConfig();
      if (!hasProviderConfig) {
        console.log(`当前提供商(${setting.storageProvider})配置不完整，自动同步不会启动`);
      }
      
      if (setting.autoSync && setting.syncInterval && setting.syncInterval > 0 && hasProviderConfig) {
        console.log(`[${new Date().toLocaleString()}] 自动同步已启用，间隔: ${setting.syncInterval}分钟`);
        startAutoSync(setting.syncInterval);
      } else {
        console.log(`[${new Date().toLocaleString()}] 自动同步未启用或间隔无效 - autoSync: ${setting.autoSync}, syncInterval: ${setting.syncInterval}`);
        stopAutoSync();
      }
      
      // 记录初始化状态
      browser.storage.local.set({ 
        autoSyncInitialized: true,
        autoSyncInitTime: Date.now(),
        autoSyncEnabled: setting.autoSync,
        autoSyncInterval: setting.syncInterval
      }).catch((e: any) => {
        console.error('记录自动同步初始化状态失败:', e);
      });
      
      // 尝试恢复上次同步时间和数据
      try {
        const stored = await browser.storage.local.get(['lastSyncTime', 'lastSyncData']);
        if (stored.lastSyncTime) {
          console.log(`恢复上次同步时间: ${new Date(stored.lastSyncTime).toLocaleString()}`);
        }
        if (stored.lastSyncData) {
          console.log('恢复上次同步数据');
        }
      } catch (recoverError) {
        console.error('恢复同步状态失败:', recoverError);
      }
      
    } catch (error) {
      console.error('初始化自动同步失败:', error);
    }
  }
  
  // 启动自动同步
  function startAutoSync(intervalMinutes: number) {
    try {
      // 先清除可能存在的定时器
      stopAutoSync();
      
      // 确保间隔至少为1分钟（chrome.alarms的最小间隔）
      const safeMinutes = Math.max(1, Math.floor(intervalMinutes));
      
      console.log(`准备启动自动同步，间隔: ${safeMinutes}分钟`);
      
      // 记录设定的时间间隔到本地存储，以便调试
      browser.storage.local.set({ actualSyncIntervalMinutes: safeMinutes, syncTimerStatus: 'starting' })
        .catch((e: any) => console.error('保存实际同步间隔失败:', e));
      
      // 使用 chrome.alarms 替代 setTimeout，确保在 Service Worker 休眠时也能工作
      const minutes = safeMinutes;
      console.log(`计算后的间隔分钟数: ${minutes}分钟`);
      
      // 创建定期闹钟
      chrome.alarms.create(SYNC_ALARM_NAME, {
        delayInMinutes: minutes,
        periodInMinutes: minutes
      });
      
      // 记录定时器状态到存储
      browser.storage.local.set({ 
        syncTimerStatus: 'active', 
        syncTimerCreatedAt: Date.now(),
        syncTimerIntervalMinutes: intervalMinutes 
      })
        .catch((e: any) => console.error('记录定时器状态失败:', e));
        
      console.log(`自动同步闹钟已创建，间隔: ${intervalMinutes}分钟`);
      
      // 立即执行一次检查
      checkRemoteChanges().catch((error: any) => {
        console.error('立即同步检查失败:', error);
      });
      
    } catch (error) {
      console.error('启动自动同步失败:', error);
      
      // 记录错误状态
      browser.storage.local.set({ 
        syncTimerStatus: 'start_error',
        startSyncError: String(error)
      })
        .catch((e: any) => console.error('记录启动自动同步失败状态失败:', e));
    }
  }
  
  // 停止自动同步
  function stopAutoSync() {
    try {
      console.log('尝试停止自动同步');
      
      // 清除 chrome.alarms
      chrome.alarms.clear(SYNC_ALARM_NAME);
      
      // 记录停止状态
      browser.storage.local.set({ 
        syncTimerStatus: 'stopped', 
        syncTimerStoppedAt: Date.now()
      })
        .catch((e: any) => console.error('记录停止定时器状态失败:', e));
        
      console.log('自动同步已停止');
    } catch (error) {
      console.error('停止自动同步失败:', error);
      
      // 记录错误状态
      browser.storage.local.set({ 
        syncTimerStatus: 'stop_error',
        stopSyncError: String(error)
      })
        .catch((e: any) => console.error('记录停止自动同步失败状态失败:', e));
    }
  }
  
  // 检查远程书签变化
  async function checkRemoteChanges() {
    // 如果当前正在进行其他操作，则跳过本次检查
    if (curOperType !== OperType.NONE) {
      console.log('当前正在进行其他操作，跳过远程变化检查');
      return;
    }
    
    try {
      console.log(`[${new Date().toLocaleString()}] 开始检查远程书签变化...`);
      
      const setting = await Setting.build();
      // 新增：使用新的通用提供商配置检查方法
      const hasProviderConfig = setting.hasCompleteProviderConfig();
      if (!hasProviderConfig) {
        console.log(`当前提供商(${setting.storageProvider})配置不完整，跳过远程变化检查`);
        return;
      }
      const service = await SyncServiceFactory.create(setting);
      
      // 获取远程数据
      const content = await service.get();
      if (!content) {
        console.log('远程没有数据');
        return;
      }
      
      const syncdata: SyncDataInfo = JSON.parse(content);
      if (!syncdata.bookmarks) {
        console.log('远程数据格式无效');
        return;
      }
      
      // 计算远程书签数量
      const remoteCount = getBookmarkCount(syncdata.bookmarks);
      
      // 获取本地存储的远程计数
      const storedData = await browser.storage.local.get('remoteCount');
      const storedRemoteCount = storedData.remoteCount || 0;
      
      console.log(`[${new Date().toLocaleString()}] 远程书签计数: ${remoteCount}, 存储的计数: ${storedRemoteCount}`);
      
      if (remoteCount !== storedRemoteCount) {
        console.log(`检测到远程书签变化: ${storedRemoteCount} -> ${remoteCount}`);
        
        // 更新存储的远程计数
        await browser.storage.local.set({ remoteCount: remoteCount });
        
        // 通知UI更新
        try {
        browser.runtime.sendMessage({ name: 'countsUpdated' }).catch(() => {});
        } catch (msgError) {
        // 忽略消息发送错误
        }
        
        
        // 远程有变更，显示红色感叹号
        showAlertBadge();
        
        // 自动下载更新本地书签
        console.log('远程书签已更新，开始自动下载更新本地书签...');
        try {
          await downloadBookmarks();
          console.log('自动下载更新完成');
        } catch (downloadError) {
          console.error('自动下载更新失败:', downloadError);
          // 如果自动下载失败，至少通知用户有更新
          console.log('自动下载失败，请手动同步');
        }
      } else {
        console.log('远程书签无变化');
        // 根据当前计数状态更新徽标（若一致则清除）
        reconcileBadge();
      }
      
    } catch (error) {
      console.error('检查远程变化失败:', error);
    }
  }
  
  // 消息监听器
  browser.runtime.onMessage.addListener((msg: any, sender: any, sendResponse: any) => {
    console.log('收到消息:', msg);
    
    if (msg.name === 'upload') {
      uploadBookmarks().then(() => {
        sendResponse({ success: true });
      }).catch((error: any) => {
        console.error('上传失败:', error);
        sendResponse({ success: false, error: error.message });
      });
      return true;
    }
    
    if (msg.name === 'download') {
      downloadBookmarks().then(() => {
        sendResponse({ success: true });
      }).catch((error: any) => {
        console.error('下载失败:', error);
        sendResponse({ success: false, error: error.message });
      });
      return true;
    }
    
    if (msg.name === 'getSetting') {
      Setting.build().then((setting) => {
        sendResponse({ 
          success: true, 
          setting: {
            storageProvider: (setting as any).storageProvider || 'webdav',
            useWebDAV: setting.useWebDAV,
            webDAVUrl: setting.webDAVUrl,
            webDAVUsername: setting.webDAVUsername,
            webDAVPassword: setting.webDAVPassword,
            autoSync: setting.autoSync,
            syncInterval: setting.syncInterval
          }
        });
      }).catch((error: any) => {
        console.error('获取设置失败:', error);
        sendResponse({ success: false, error: error.message });
      });
      return true;
    }
    
    if (msg.name === 'updateSetting') {
      if (msg.setting) {
        Setting.build().then(async (setting) => {
          if (msg.setting.storageProvider !== undefined) (setting as any).storageProvider = msg.setting.storageProvider;
          if (msg.setting.useWebDAV !== undefined) setting.useWebDAV = msg.setting.useWebDAV;
          if (msg.setting.webDAVUrl !== undefined) setting.webDAVUrl = msg.setting.webDAVUrl;
          if (msg.setting.webDAVUsername !== undefined) setting.webDAVUsername = msg.setting.webDAVUsername;
          if (msg.setting.webDAVPassword !== undefined) setting.webDAVPassword = msg.setting.webDAVPassword;
          if (msg.setting.googleDriveToken !== undefined) setting.googleDriveToken = msg.setting.googleDriveToken;
          if (msg.setting.googleDriveUserEmail !== undefined) setting.googleDriveUserEmail = msg.setting.googleDriveUserEmail;
          if (msg.setting.autoSync !== undefined) setting.autoSync = msg.setting.autoSync;
          if (msg.setting.syncInterval !== undefined) setting.syncInterval = msg.setting.syncInterval;
          
          await setting.save();
          
          // 重新初始化自动同步设置
          await initAutoSync();
          
          sendResponse({ success: true });
        }).catch((error: any) => {
          console.error('更新设置失败:', error);
          sendResponse({ success: false, error: error.message });
        });
      } else {
        sendResponse({ success: false, error: '缺少设置数据' });
      }
      return true;
    }
    
    if (msg.name === 'testWebDAVConnection') {
      if (msg.config) {
        Setting.build().then(async (testSetting) => {
          try {
            // 重置为测试配置
            (testSetting as any).storageProvider = 'webdav';
            testSetting.useWebDAV = true;
            testSetting.webDAVUrl = msg.config.webDAVUrl;
            testSetting.webDAVUsername = msg.config.webDAVUsername;
            testSetting.webDAVPassword = msg.config.webDAVPassword;
            
            const service = await SyncServiceFactory.create(testSetting);
            // 使用服务内置的 test()，更能准确校验 401/403
            if (typeof (service as any).test === 'function') {
              const ok = await (service as any).test();
              sendResponse(ok ? { success: true, message: '连接成功' } : { success: false, error: '认证失败或服务器不可用' });
            } else {
              // 回退：尝试一次 GET；若 404 视为连通但无文件
              try {
                const content = await service.get();
                sendResponse({ success: true, message: content ? '连接成功' : '连接成功（远程暂无数据）' });
              } catch (e: any) {
                sendResponse({ success: false, error: e?.message || String(e) });
              }
            }
          } catch (error: any) {
            // 静默日志，仅把错误返回给前端
            sendResponse({ success: false, error: error?.message || String(error) });
          }
        }).catch((error: any) => {
          // 静默日志，仅把错误返回给前端
          sendResponse({ success: false, error: '创建测试设置失败: ' + (error?.message || String(error)) });
        });
      } else {
        sendResponse({ success: false, error: '缺少配置数据' });
      }
      return true;
    }
    
    return false;
  });
  
  // 书签事件监听器
  browser.bookmarks.onCreated.addListener((id: string, info: any) => {
    console.log('书签已创建:', id);
    showAlertBadge();
    autoUploadChanges();
  });
  
  browser.bookmarks.onChanged.addListener((id: string, info: any) => {
    console.log('书签已更改:', id);
    showAlertBadge();
    autoUploadChanges();
  });
  
  browser.bookmarks.onMoved.addListener((id: string, info: any) => {
    console.log('书签已移动:', id);
    showAlertBadge();
    autoUploadChanges();
  });
  
  browser.bookmarks.onRemoved.addListener((id: string, info: any) => {
    console.log('书签已删除:', id);
    showAlertBadge();
    autoUploadChanges();
  });
  
  // 上传书签
  async function uploadBookmarks() {
    if (curOperType !== OperType.NONE) {
      console.log('当前正在进行其他操作，跳过上传');
      return;
    }
    
    curOperType = OperType.UPLOAD;
    
    try {
      console.log('开始上传书签...');
      
      const setting = await Setting.build();
      const service = await SyncServiceFactory.create(setting);
      
      // 获取本地书签
      const bookmarks = await getBookmarks();
      
      // 创建同步数据
      const syncData = new SyncDataInfo();
      syncData.bookmarks = bookmarks;
      syncData.lastModified = Date.now();
      syncData.version = '1.0.0';
      
      // 上传到远程
      await service.update(syncData);
      
      // 更新本地计数
      const localCount = getBookmarkCount(bookmarks);
      await browser.storage.local.set({ 
        localCount: localCount,
        remoteCount: localCount
      });
      
      // 更新同步时间
      updateLastSyncTime();
      
      console.log('书签上传完成');
      
      // 同步成功，清除徽标
      clearAlertBadge();
      reconcileBadge();
      
      // 通知UI更新
      try {
        browser.runtime.sendMessage({ name: 'countsUpdated' }).catch(() => {});
      } catch (msgError) {
        // 忽略消息发送错误
      }
      
    } catch (error) {
      console.error('上传书签失败:', error);
      throw error;
    } finally {
      curOperType = OperType.NONE;
    }
  }
  
  // 下载书签
  async function downloadBookmarks() {
    if (curOperType !== OperType.NONE) {
      console.log('当前正在进行其他操作，跳过下载');
      return;
    }
    
    curOperType = OperType.DOWNLOAD;
    
    try {
      console.log('开始下载书签...');
      
      const setting = await Setting.build();
      const service = await SyncServiceFactory.create(setting);
      
      // 获取远程数据
      const content = await service.get();
      if (!content) {
        throw new Error('远程没有数据');
      }
      
      const syncdata: SyncDataInfo = JSON.parse(content);
      if (!syncdata.bookmarks) {
        throw new Error('远程数据格式无效');
      }
      
      // 创建书签树
      await createBookmarkTree(syncdata.bookmarks);
      
      // 更新本地计数
      const remoteCount = getBookmarkCount(syncdata.bookmarks);
      await refreshLocalCount();
      await browser.storage.local.set({ remoteCount: remoteCount });
      
      // 更新同步时间
      updateLastSyncTime();
      
      console.log('书签下载完成');
      
      // 同步成功，清除徽标
      clearAlertBadge();
      reconcileBadge();
      
      // 通知UI更新
      try {
        browser.runtime.sendMessage({ name: 'countsUpdated' }).catch(() => {});
      } catch (msgError) {
        // 忽略消息发送错误
      }
      
    } catch (error) {
      console.error('下载书签失败:', error);
      throw error;
    } finally {
      curOperType = OperType.NONE;
    }
  }
  
  // 获取书签
  async function getBookmarks(): Promise<BookmarkInfo[]> {
    const bookmarkTreeNodes = await browser.bookmarks.getTree();
    const rootNode = bookmarkTreeNodes[0];
    
    const result: BookmarkInfo[] = [];
    
    if (rootNode.children) {
      for (const child of rootNode.children) {
        // 书签栏
        if (child.title === '书签栏' || child.title === 'Bookmarks bar' || child.title === 'Bookmarks Bar' || child.id === '1') {
          const toolbarFolder = new BookmarkInfo('ToolbarFolder');
          toolbarFolder.id = 'toolbar_____';
          toolbarFolder.children = formatBookmarks(child.children || []);
          if (toolbarFolder.children && toolbarFolder.children.length > 0) {
            result.push(toolbarFolder);
          }
        }
        // 其他书签
        else if (child.title === '其他书签' || child.title === 'Other bookmarks' || child.title === 'Other Bookmarks' || child.id === '2') {
          const unfiledFolder = new BookmarkInfo('UnfiledFolder');
          unfiledFolder.id = 'unfiled_____';
          unfiledFolder.children = formatBookmarks(child.children || []);
          if (unfiledFolder.children && unfiledFolder.children.length > 0) {
            result.push(unfiledFolder);
          }
        }
        // 移动设备书签
        else if (child.title === '移动设备书签' || child.title === 'Mobile bookmarks' || child.title === 'Mobile Bookmarks' || child.id === '3') {
          const mobileFolder = new BookmarkInfo('MobileFolder');
          mobileFolder.id = 'mobile______';
          mobileFolder.children = formatBookmarks(child.children || []);
          if (mobileFolder.children && mobileFolder.children.length > 0) {
            result.push(mobileFolder);
          }
        }
      }
    }
    
    return result;
  }
  
  // 创建书签树
  async function createBookmarkTree(bookmarkList: BookmarkInfo[] | undefined) {
    if (!bookmarkList || bookmarkList.length === 0) {
      return;
    }
    
    // 清除现有书签
    const bookmarkTreeNodes = await browser.bookmarks.getTree();
    const rootNode = bookmarkTreeNodes[0];
    
    if (rootNode.children) {
      for (const child of rootNode.children) {
        if (child.id && child.children) {
          // 删除子项
          for (const grandChild of child.children) {
            if (grandChild.id) {
              try {
                await browser.bookmarks.removeTree(grandChild.id);
              } catch (error) {
                console.error('删除书签失败:', error);
              }
            }
          }
        }
      }
    }
    
    // 获取Chrome标准文件夹的映射
    const folderMap = new Map();
    if (rootNode.children) {
      for (const child of rootNode.children) {
        // 书签栏
        if (child.title === '书签栏' || child.title === 'Bookmarks bar' || child.title === 'Bookmarks Bar' || child.id === '1') {
          folderMap.set('ToolbarFolder', child.id);
          folderMap.set('toolbar_____', child.id);
        }
        // 其他书签
        else if (child.title === '其他书签' || child.title === 'Other bookmarks' || child.title === 'Other Bookmarks' || child.id === '2') {
          folderMap.set('UnfiledFolder', child.id);
          folderMap.set('unfiled_____', child.id);
        }
        // 移动设备书签
        else if (child.title === '移动设备书签' || child.title === 'Mobile bookmarks' || child.title === 'Mobile Bookmarks' || child.id === '3') {
          folderMap.set('MobileFolder', child.id);
          folderMap.set('mobile______', child.id);
        }
      }
    }
    
    // 创建新书签，根据原始结构放置到对应文件夹
    for (const bookmark of bookmarkList) {
      let targetParentId = undefined;
      
      // 根据书签的title或id确定目标文件夹
      if (bookmark.title === 'ToolbarFolder' || bookmark.id === 'toolbar_____') {
        targetParentId = folderMap.get('ToolbarFolder');
        // 创建ToolbarFolder下的子项
        if (bookmark.children) {
          for (const child of bookmark.children) {
            await createBookmarkRecursive(child, targetParentId);
          }
        }
      } else if (bookmark.title === 'UnfiledFolder' || bookmark.id === 'unfiled_____') {
        targetParentId = folderMap.get('UnfiledFolder');
        // 创建UnfiledFolder下的子项
        if (bookmark.children) {
          for (const child of bookmark.children) {
            await createBookmarkRecursive(child, targetParentId);
          }
        }
      } else if (bookmark.title === 'MobileFolder' || bookmark.id === 'mobile______') {
        targetParentId = folderMap.get('MobileFolder');
        // 创建MobileFolder下的子项
        if (bookmark.children) {
          for (const child of bookmark.children) {
            await createBookmarkRecursive(child, targetParentId);
          }
        }
      } else {
        // 对于其他书签，默认放到书签栏
        targetParentId = folderMap.get('ToolbarFolder') || (rootNode.children && rootNode.children[0] ? rootNode.children[0].id : undefined);
        await createBookmarkRecursive(bookmark, targetParentId);
      }
    }
  }
  
  // 递归创建书签
  async function createBookmarkRecursive(bookmark: BookmarkInfo, parentId?: string) {
    try {
      if (bookmark.url) {
        // 创建书签
        await browser.bookmarks.create({
          parentId: parentId,
          title: bookmark.title,
          url: bookmark.url
        });
      } else {
        // 创建文件夹
        const folder = await browser.bookmarks.create({
          parentId: parentId,
          title: bookmark.title
        });
        
        // 递归创建子项
        if (bookmark.children) {
          for (const child of bookmark.children) {
            await createBookmarkRecursive(child, folder.id);
          }
        }
      }
    } catch (error) {
      console.error('创建书签失败:', error);
    }
  }
  
  // 计算书签数量
  function getBookmarkCount(bookmarkList: BookmarkInfo[] | undefined): number {
    if (!bookmarkList) return 0;
    
    let count = 0;
    for (const bookmark of bookmarkList) {
      if (bookmark.url) {
        count++;
      }
      if (bookmark.children) {
        count += getBookmarkCount(bookmark.children);
      }
    }
    return count;
  }
  
  // 刷新本地计数
  async function refreshLocalCount() {
    const bookmarks = await getBookmarks();
    const localCount = getBookmarkCount(bookmarks);
    await browser.storage.local.set({ localCount: localCount });
  }
  
  // 更新最后同步时间
  function updateLastSyncTime() {
    const now = Date.now();
    browser.storage.local.set({ lastSyncTime: now })
      .catch((e: any) => console.error('更新同步时间失败:', e));
  }
  
  // 自动上传变化
  async function autoUploadChanges() {
    try {
      const setting = await Setting.build();
      // 新增：使用新的通用提供商配置检查方法
      const hasProviderConfig = setting.hasCompleteProviderConfig();
      if (!hasProviderConfig) {
        console.log(`当前提供商(${setting.storageProvider})配置不完整，跳过自动上传`);
        return;
      }
      if (setting.autoSync) {
        console.log('检测到书签变化，准备自动上传');
        // 延迟一点时间，避免频繁操作
        setTimeout(() => {
          uploadBookmarks().catch((error: any) => {
            console.error('自动上传失败:', error);
          });
        }, 2000);
      }
    } catch (error) {
      console.error('自动上传检查失败:', error);
    }
  }
  
  // 格式化书签
  function formatBookmarks(bookmarks: BookmarkInfo[]): BookmarkInfo[] | undefined {
    if (!bookmarks || bookmarks.length === 0) {
      return undefined;
    }
    
    const result: BookmarkInfo[] = [];
    
    for (const bookmark of bookmarks) {
      const formatted = format(bookmark);
      if (formatted) {
        result.push(formatted);
      }
    }
    
    return result.length > 0 ? result : undefined;
  }
  
  // 格式化单个书签
  function format(b: BookmarkInfo): BookmarkInfo {
    const result: BookmarkInfo = {
      id: b.id,
      title: b.title || '',
      url: b.url,
      dateAdded: b.dateAdded,
      dateGroupModified: b.dateGroupModified,
      index: b.index,
      parentId: b.parentId
    };
    
    if (b.children && b.children.length > 0) {
      result.children = formatBookmarks(b.children);
    }
    
    return result;
  }
});

// 导入必要的模块
import { Setting } from '../utils/setting';
import iconLogo from '../assets/icon.png';
import { OperType, BookmarkInfo, SyncDataInfo } from '../utils/models';
import { SyncServiceFactory } from '../utils/sync-service';

// 声明全局变量
declare const browser: any;
declare const chrome: any;
declare const defineBackground: any;

// 徽标控制：显示/清除红色感叹号
function showAlertBadge() {
  try {
    browser.action.setBadgeBackgroundColor({ color: '#ff3b30' });
    browser.action.setBadgeText({ text: '!' });
  } catch (e) {
    console.error('设置徽标失败:', e);
  }
}

function clearAlertBadge() {
  try {
    browser.action.setBadgeText({ text: '' });
  } catch (e) {
    console.error('清除徽标失败:', e);
  }
}

// 根据本地与远程计数同步徽标状态
async function reconcileBadge() {
  try {
    const data = await browser.storage.local.get(['localCount', 'remoteCount']);
    const lc = data.localCount;
    const rc = data.remoteCount;
    if (typeof lc === 'number' && typeof rc === 'number') {
      if (lc === rc) {
        clearAlertBadge();
      } else {
        showAlertBadge();
      }
    }
  } catch (e) {
    console.error('更新徽标状态失败:', e);
  }
}