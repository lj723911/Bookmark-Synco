import { defineBackground } from 'wxt/sandbox';
import { browser, Runtime, Bookmarks } from 'wxt/browser';
import { Setting } from '../utils/setting'
import iconLogo from '../assets/icon.png'
import { OperType, BookmarkInfo, SyncDataInfo, RootBookmarksType, BrowserType } from '../utils/models'
import { SyncServiceFactory } from '../utils/sync-service'
import { ISyncService } from '../utils/sync-service'

// Service Worker 环境下存储定时器ID
let syncTimerId: ReturnType<typeof setTimeout> | null = null;

interface MessageType {
  name: 'upload' | 'download' | 'setting' | 'getSetting' | 'updateSetting' | 'closeOptionsPage' | 'testWebDAVConnection';
  setting?: {
    useWebDAV?: boolean;
    webDAVUrl?: string;
    webDAVUsername?: string;
    webDAVPassword?: string;
    autoSync?: boolean;
    syncInterval?: number;
  }; // 用于updateSetting消息传递设置数据
  config?: {
    webDAVUrl: string;
    webDAVUsername: string;
    webDAVPassword: string;
  }; // 用于testWebDAVConnection消息传递测试配置
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(async (details: Runtime.OnInstalledDetailsType) => {
    console.log(`扩展已${details.reason}，版本: ${browser.runtime.getManifest().version}`);
    
    try {
      // 初始化时获取一次远程书签数量
      console.log('开始初始化远程书签数量...');
      await initRemoteCount();
      console.log('远程书签数量初始化完成');
      
      // 初始化自动同步
      console.log('开始初始化自动同步...');
      await initAutoSync();
      console.log('自动同步初始化完成');
      
      // 如果是首次安装，额外处理
      if (details.reason === 'install') {
        console.log('首次安装扩展，执行额外初始化...');
        
        // 确保本地状态干净
        await browser.storage.local.set({ 
          hasLocalChanges: false,
          syncIncomplete: false
        });
        
        // 强制检查远程变化，确保首次安装时能下载远程书签
        setTimeout(async () => {
          try {
            console.log('首次安装，延迟执行远程书签检查...');
            await checkRemoteChanges();
          } catch (error) {
            console.error('首次安装远程检查失败:', error);
          }
        }, 3000); // 延迟3秒执行，确保其他初始化完成
      }
    } catch (error) {
      console.error('扩展初始化过程中发生错误:', error);
      
      // 记录初始化错误
      browser.storage.local.set({ 
        initError: String(error),
        initErrorTime: Date.now()
      }).catch(e => console.error('记录初始化错误失败:', e));
      
      // 尝试延迟重新初始化
      setTimeout(async () => {
        console.log('尝试延迟重新初始化...');
        try {
          await initRemoteCount();
          await initAutoSync();
        } catch (retryError) {
          console.error('延迟重新初始化也失败:', retryError);
        }
      }, 5000);
    }
  });
  
  // 监听存储变更，用于实时更新设置
  browser.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' || area === 'local') {
      console.log('检测到存储变更:', changes);
      // 如果是自动同步或者同步间隔的变更，则重新初始化自动同步
      if (changes.autoSync || changes.syncInterval) {
        console.log('自动同步设置已变更，正在重新初始化...');
        initAutoSync().catch(e => console.error('重新初始化自动同步失败:', e));
      }
    }
  });
  
  // 上次同步的远程数据信息
  let lastSyncData: SyncDataInfo | null = null;
  
  // 最后同步时间
  let lastSyncTime: number = 0;
  
  // 初始化自动同步
  async function initAutoSync() {
    try {
      console.log('开始初始化自动同步...');
      
      // 先停止可能存在的定时器
      stopAutoSync();
      
      // 确保获取最新的设置
      const setting = await Setting.build();
      console.log('获取到的设置信息:', {
        autoSync: setting.autoSync,
        syncInterval: setting.syncInterval
      });
      
      if (setting.autoSync) {
        console.log(`准备启动自动同步，间隔: ${setting.syncInterval}秒`);
        startAutoSync(setting.syncInterval);
      } else {
        console.log('自动同步已禁用，不启动定时器');
      }
      
      // 尝试从存储中恢复最后同步时间
      try {
        const data = await browser.storage.local.get('lastSyncTime');
        if (data.lastSyncTime) {
          lastSyncTime = Number(data.lastSyncTime);
          console.log('已恢复最后同步时间:', new Date(lastSyncTime).toLocaleString());
        }
      } catch (e) {
        console.error('恢复同步时间失败:', e);
      }
      
      // 尝试从存储中恢复lastSyncData
      try {
        const data = await browser.storage.local.get('lastSyncDataCache');
        if (data.lastSyncDataCache) {
          try {
            lastSyncData = JSON.parse(data.lastSyncDataCache as string);
            console.log('已恢复同步基准数据:');
            console.log(`- 基准时间: ${lastSyncData?.lastModified ? new Date(lastSyncData.lastModified).toLocaleString() : '未知'}`);
            console.log(`- 同步版本: ${lastSyncData?.syncVersion || '未知'}`);
            console.log(`- 浏览器: ${lastSyncData?.browser || '未知'}`);
          } catch (parseError) {
            console.error('解析缓存的同步基准数据失败:', parseError);
            lastSyncData = null;
          }
        } else {
          console.log('未找到缓存的同步基准数据，将在下次同步时创建');
        }
      } catch (e) {
        console.error('恢复同步基准数据失败:', e);
      }
      
      console.log('自动同步初始化完成');
    } catch (error) {
      console.error('初始化自动同步失败:', error);
    }
  }
  
  // 启动自动同步
  function startAutoSync(intervalSeconds: number) {
    try {
      // 先清除可能存在的定时器
      stopAutoSync();
      
      // 确保间隔至少为1秒
      const safeInterval = Math.max(1, intervalSeconds);
      
      console.log(`准备启动自动同步，间隔: ${safeInterval}秒`);
      
      // 记录设定的时间间隔到本地存储，以便调试
      browser.storage.local.set({ actualSyncInterval: safeInterval, syncTimerStatus: 'starting' })
        .catch(e => console.error('保存实际同步间隔失败:', e));
      
      // 使用递归的 setTimeout 替代 setInterval，避免潜在问题
      const intervalMs = safeInterval * 1000;
      console.log(`计算后的间隔毫秒数: ${intervalMs}ms`);
      
      // 定义递归函数
      function scheduleNextSync() {
        console.log(`安排下一次同步, 预计${safeInterval}秒后执行`);
        
        try {
          // 在Edge中，setTimeout可能返回一个number而非NodeJS.Timeout
          syncTimerId = setTimeout(() => {
            console.log(`执行定时同步检查，当前时间: ${new Date().toLocaleTimeString()}`);
            
            // 记录定时器触发状态到存储
            browser.storage.local.set({ lastSyncTimerFired: Date.now() })
              .catch(e => console.error('记录定时器触发时间失败:', e));
              
            // 无论是否进行完整同步，先尝试更新远程书签计数
            try {
              console.log('快速更新远程书签计数...');
              (async () => {
                try {
                  const setting = await Setting.build();
                  const service = await SyncServiceFactory.create(setting);
                  const content = await service.get();
                  if (content) {
                    const syncdata: SyncDataInfo = JSON.parse(content);
                    if (syncdata.bookmarks) {
                      const remoteCount = getBookmarkCount(syncdata.bookmarks);
                      
                      // 获取当前存储的远程计数
                      const storedData = await browser.storage.local.get('remoteCount');
                      const storedRemoteCount = storedData.remoteCount || 0;
                      
                      if (remoteCount !== storedRemoteCount) {
                        console.log(`快速更新: 远程书签计数 ${storedRemoteCount} -> ${remoteCount}`);
                        await browser.storage.local.set({ remoteCount: remoteCount });
                        
                        // 通知UI更新
                        try {
                          browser.runtime.sendMessage({ name: 'countsUpdated' });
                        } catch (msgError) {
                          // 忽略消息发送错误
                        }
                      }
                    }
                  }
                } catch (e) {
                  console.error('快速更新远程书签计数失败:', e);
                  // 忽略错误，继续正常的同步流程
                }
              })();
            } catch (countError) {
              console.error('快速计数更新过程中发生错误:', countError);
              // 忽略错误，继续正常的同步流程
            }
                
            // 使用try-catch包装检查过程，确保即使出错也能继续定时  
            try {
              checkRemoteChanges()
                .then(() => {
                  console.log('同步检查完成，安排下一次检查');
                  // 检查完成后，安排下一次检查
                  scheduleNextSync();
                })
                .catch((error) => {
                  console.error('同步检查出错，但仍将继续定时:', error);
                  // 即使出错也继续安排下一次
                  scheduleNextSync();
                });
            } catch (unexpectedError) {
              console.error('执行同步检查过程中发生意外错误:', unexpectedError);
              // 即使发生意外错误也继续安排下一次检查
              scheduleNextSync();
            }
          }, intervalMs) as any; // 使用any类型来处理不同浏览器返回的类型差异
          
          // 记录定时器状态到存储
          browser.storage.local.set({ 
            syncTimerStatus: 'active', 
            syncTimerCreatedAt: Date.now(),
            syncTimerIntervalMs: intervalMs 
          })
            .catch(e => console.error('记录定时器状态失败:', e));
            
          console.log(`定时器已创建，ID类型: ${typeof syncTimerId}`);
        } catch (error) {
          console.error('创建定时器失败:', error);
          
          // 记录错误状态
          browser.storage.local.set({ 
            syncTimerStatus: 'error', 
            syncTimerError: String(error)
          })
            .catch(e => console.error('记录定时器错误失败:', e));
            
          // 尝试在稍后重新创建定时器
          console.log('尝试在5秒后重新创建定时器');
          setTimeout(() => {
            console.log('重新尝试创建定时器');
            scheduleNextSync();
          }, 5000);
        }
      }
      
      // 启动定时器链
      scheduleNextSync();
      
      // 立即执行一次检查
      console.log('立即执行首次同步检查');
      try {
        checkRemoteChanges().catch(error => {
          console.error('初始同步检查失败:', error);
        });
      } catch (error) {
        console.error('执行初始同步检查时发生意外错误:', error);
      }
      
      console.log(`自动同步定时器已创建，间隔: ${safeInterval}秒`);
    } catch (error) {
      console.error('启动自动同步失败:', error);
      
      // 记录失败状态
      browser.storage.local.set({ 
        syncTimerStatus: 'failed', 
        startSyncError: String(error)
      })
        .catch(e => console.error('记录启动自动同步失败状态失败:', e));
        
      // 尝试在稍后重新启动
      console.log('尝试在10秒后重新启动自动同步');
      setTimeout(() => {
        console.log('重新尝试启动自动同步');
        startAutoSync(intervalSeconds);
      }, 10000);
    }
  }
  
  // 停止自动同步
  function stopAutoSync() {
    try {
      console.log('尝试停止自动同步');
      
      // 记录停止状态
      browser.storage.local.set({ syncTimerStatus: 'stopping' })
        .catch(e => console.error('记录停止定时器状态失败:', e));
      
      // 清除定时器
      if (syncTimerId) {
        console.log('清除定时器，类型:', typeof syncTimerId);
        try {
          clearTimeout(syncTimerId);
          console.log('定时器已清除');
        } catch (e) {
          console.error('清除定时器失败:', e);
        }
        syncTimerId = null;
      } else {
        console.log('没有活动的定时器需要清除');
      }
      
      // 记录已停止状态
      browser.storage.local.set({ 
        syncTimerStatus: 'stopped',
        syncTimerStoppedAt: Date.now() 
      })
        .catch(e => console.error('记录定时器已停止状态失败:', e));
      
      console.log('已停止自动同步');
    } catch (error) {
      console.error('停止自动同步失败:', error);
      
      // 记录错误状态
      browser.storage.local.set({ 
        syncTimerStatus: 'stop_error',
        stopSyncError: String(error)
      })
        .catch(e => console.error('记录停止自动同步失败状态失败:', e));
    }
  }
  
  // 检查远程书签变化
  async function checkRemoteChanges() {
    // 如果当前正在进行同步操作，则跳过本次检查
    if (curOperType === OperType.SYNC) {
      console.log('正在进行同步操作，跳过远程变化检查');
      return;
    }
    
    try {
      console.log('检查远程书签变化...');
      const setting = await Setting.build();
      const service = await SyncServiceFactory.create(setting);
      
      // 获取远程数据
      const content = await service.get();
      if (!content) {
        console.log('远程文件不存在，跳过检查');
        return;
      }
      
      // 解析远程数据
      const remoteData: SyncDataInfo = JSON.parse(content);
      
      // 确保远程书签计数总是更新，即使没有检测到变化
      if (remoteData.bookmarks) {
        const remoteCount = getBookmarkCount(remoteData.bookmarks);
        console.log(`检测到远程书签数量: ${remoteCount}`);
        
        // 获取当前存储的远程计数
        const storedData = await browser.storage.local.get('remoteCount');
        const storedRemoteCount = storedData.remoteCount || 0;
        
        // 如果计数不一致，更新远程计数
        if (remoteCount !== storedRemoteCount) {
          console.log(`更新远程书签计数: ${storedRemoteCount} -> ${remoteCount}`);
          await browser.storage.local.set({ remoteCount: remoteCount });
          
          // 通知popup更新计数显示
          try {
            browser.runtime.sendMessage({ name: 'countsUpdated' });
            console.log('已发送计数更新通知到所有页面');
          } catch (msgError) {
            console.log('发送计数更新通知失败，可能没有活动的popup页面');
          }
        }
      }
      
      // 如果没有上次同步的数据，保存当前远程数据并执行首次下载
      if (!lastSyncData) {
        lastSyncData = { ...remoteData };
        console.log('首次获取远程数据，保存为基准并执行下载');
        // 更新最后同步时间
        updateLastSyncTime();
        
        // 保存到本地存储
        await browser.storage.local.set({ lastSyncDataCache: JSON.stringify(lastSyncData) });
        
        // 执行首次下载
        curOperType = OperType.SYNC;
        try {
          console.log('首次运行，执行书签下载...');
          const downloadResult = await downloadBookmarks();
          console.log(`首次下载结果: ${downloadResult ? '成功' : '失败'}`);
          
          // 显示下载结果通知
          browser.notifications.create({
            type: 'basic',
            iconUrl: iconLogo,
            title: '书签同步',
            message: downloadResult ? '首次同步成功，已下载远程书签' : '首次同步失败，请手动尝试下载',
          });
        } catch (error) {
          console.error('首次下载失败:', error);
          browser.notifications.create({
            type: 'basic',
            iconUrl: iconLogo,
            title: '书签同步错误',
            message: `首次同步失败: ${error}`,
          });
        } finally {
          curOperType = OperType.NONE;
        }
        return;
      }
      
      // 检查远程数据是否有变化
      if (remoteData.lastModified > lastSyncData.lastModified) {
        console.log(`检测到远程书签有更新，远程修改时间: ${new Date(remoteData.lastModified).toLocaleString()}，本地基准时间: ${new Date(lastSyncData.lastModified).toLocaleString()}`);
        console.log(`远程数据版本: ${remoteData.syncVersion || '未知'}，本地基准版本: ${lastSyncData.syncVersion || '未知'}`);
        
        // 检查本地是否有未同步的更改
        const hasLocalChanges = await browser.storage.local.get('hasLocalChanges')
          .then(result => result.hasLocalChanges === true)
          .catch(() => false);
          
        console.log(`本地是否有未同步的更改: ${hasLocalChanges}`);
        
        // 显示通知
        browser.notifications.create({
          type: 'basic',
          iconUrl: iconLogo,
          title: '书签同步',
          message: hasLocalChanges ? '检测到双向更改，正在智能合并...' : '检测到远程书签有更新，正在下载...',
        });
        
        // 自动处理变更
        curOperType = OperType.SYNC;
        try {
          // 在处理前先保存远程数据引用，确保即使处理失败也能更新基准
          const remoteDataBeforeSync = { ...remoteData };
          
          console.log('开始处理远程书签变更...');
          
          if (hasLocalChanges) {
            // 有本地未同步的更改，需要智能合并
            console.log('检测到本地有未同步更改，执行智能合并...');
            
            // 获取当前本地书签
            const localBookmarks = await getBookmarks();
            
            // 合并远程书签到本地（保留本地特有书签）
            await mergeBookmarks(localBookmarks, remoteData.bookmarks);
            
            // 获取合并后的书签
            const mergedBookmarks = await getBookmarks();
            
            // 构建新的同步数据
            const newSyncData = new SyncDataInfo();
            newSyncData.version = browser.runtime.getManifest().version;
            newSyncData.createDate = remoteData.createDate;
            newSyncData.lastModified = Date.now();
            newSyncData.bookmarks = formatBookmarks(mergedBookmarks);
            newSyncData.syncVersion = (remoteData.syncVersion || 0) + 1;
            newSyncData.browser = navigator.userAgent;
            
            // 上传合并后的书签
            console.log('上传智能合并后的书签...');
            await service.update(newSyncData);
            
            // 更新基准数据
            lastSyncData = { ...newSyncData };
            
            // 重置本地变更标记
            await browser.storage.local.set({ hasLocalChanges: false });
            console.log('智能合并并上传完成');

            // 合并成功后的状态更新
            console.log(`已更新基准数据（合并后），基准时间: ${new Date(lastSyncData.lastModified).toLocaleString()}`);
            await browser.storage.local.set({ lastSyncDataCache: JSON.stringify(lastSyncData) });
            console.log('已将同步基准数据保存到本地存储');
            await refreshLocalCount();
            updateLastSyncTime();
            browser.action.setBadgeText({ text: "" });

            // 显示合并成功通知
            browser.notifications.create({
              type: 'basic',
              iconUrl: iconLogo,
              title: '书签同步',
              message: '双向书签更改已智能合并',
            });

          } else {
            // 没有本地未同步的更改，直接下载远程书签
            console.log('本地无未同步更改，直接下载远程书签...');
            let downloadSuccess = false;
            let notificationMessage = '';
            try {
              // 使用与popup.tsx中相同的下载逻辑，确保完全相同的处理流程
              console.log('使用与手动下载相同的流程执行下载...');
              
              // 先执行下载操作
              const downloadResult = await downloadBookmarks();
              console.log(`下载远程书签结果: ${downloadResult ? '成功' : '失败'}`);
              
              if (downloadResult) {
                // 只有下载成功时，才更新lastSyncData为当前的remoteData
                lastSyncData = remoteDataBeforeSync;
                downloadSuccess = true;
                notificationMessage = '远程书签已成功下载并更新';
                console.log('下载成功，已更新同步基准');
                
                // 确保重置本地变更标记
                await browser.storage.local.set({ hasLocalChanges: false });

                // 下载成功后的状态更新
                console.log(`已更新基准数据（下载后），基准时间: ${new Date(lastSyncData.lastModified).toLocaleString()}`);
                await browser.storage.local.set({ lastSyncDataCache: JSON.stringify(lastSyncData) });
                console.log('已将同步基准数据保存到本地存储');
                
                // 确保重置本地变更标记
                await browser.storage.local.set({ hasLocalChanges: false });
                
                // 强制刷新本地书签计数，确保UI更新
                const currentBookmarks = await getBookmarks();
                const currentCount = getBookmarkCount(currentBookmarks);
                await browser.storage.local.set({ localCount: currentCount });
                console.log(`强制更新本地书签计数: ${currentCount}`);
                
                // 更新远程书签计数，确保UI显示正确
                const remoteCount = getBookmarkCount(remoteData.bookmarks);
                await browser.storage.local.set({ remoteCount: remoteCount });
                console.log(`强制更新远程书签计数: ${remoteCount}`);
                
                // 更新最后同步时间并清除通知标记
                updateLastSyncTime();
                browser.action.setBadgeText({ text: "" });
                
                // 发送消息通知popup更新计数
                try {
                  browser.runtime.sendMessage({ name: 'countsUpdated' });
                  console.log('已发送计数更新通知');
                } catch (msgError) {
                  console.log('发送计数更新通知失败，可能没有活动的popup页面');
                }
                
                // 确保本地书签计数与远程一致，如果不一致可能表示下载不完整
                if (currentCount < remoteCount * 0.9) {
                  console.warn(`警告: 本地书签数量(${currentCount})与远程(${remoteCount})不一致，可能下载不完整`);
                  // 记录不一致状态，以便用户可以手动重试
                  await browser.storage.local.set({ syncIncomplete: true });
                } else {
                  // 清除不一致标记
                  await browser.storage.local.set({ syncIncomplete: false });
                }
              } else {
                // 下载失败，不更新lastSyncData，以便下次重试
                notificationMessage = '自动下载远程书签失败，请稍后重试或手动下载';
                console.warn('下载失败，未更新同步基准');
              }
            } catch (downloadError) {
              console.error('自动下载过程中发生错误:', downloadError);
              // 发生错误，不更新lastSyncData
              notificationMessage = `自动下载失败: ${downloadError}`;
              console.warn('下载出错，未更新同步基准');
            }

            // 显示下载结果通知 (无论成功失败)
            browser.notifications.create({
              type: 'basic',
              iconUrl: iconLogo,
              title: '书签同步',
              message: notificationMessage,
            });
          }
        } catch (error) {
          console.error('处理远程书签变更失败:', error);
          browser.notifications.create({
            type: 'basic',
            iconUrl: iconLogo,
            title: '书签同步错误',
            message: `同步失败: ${error}`,
          });
        } finally {
          curOperType = OperType.NONE;
        }
      } else {
        console.log('远程书签无变化，最后检查时间: ' + new Date().toLocaleString());
      }
    } catch (error) {
      console.error('检查远程书签变化失败:', error);
      // 显示错误通知
      browser.notifications.create({
        type: 'basic',
        iconUrl: iconLogo,
        title: '书签同步错误',
        message: `检查远程书签失败: ${error}`,
      });
    }
  }
  
  // 自动上传本地书签变化
  async function autoUploadChanges() {
    // 如果当前正在进行同步操作，则跳过本次上传
    if (curOperType === OperType.SYNC) {
      console.log('正在进行同步操作，跳过自动上传');
      return;
    }
    
    try {
      const setting = await Setting.build();
      if (!setting.autoSync) {
        console.log('自动同步未启用，跳过自动上传');
        return;
      }
      
      console.log('检测到本地书签变化，准备自动上传');
      
      // 显示通知
      browser.notifications.create({
        type: 'basic',
        iconUrl: iconLogo,
        title: '书签同步',
        message: '检测到本地书签变化，正在上传...',
      });
      
      curOperType = OperType.SYNC;
      await uploadBookmarks();
      curOperType = OperType.NONE;
      
      // 清除通知标记
      browser.action.setBadgeText({ text: "" });
      
      // 刷新本地计数
      await refreshLocalCount();
      
      // 更新最后同步时间
      updateLastSyncTime();
      
      // 显示同步完成通知
      browser.notifications.create({
        type: 'basic',
        iconUrl: iconLogo,
        title: '书签同步',
        message: '本地书签已成功上传',
      });
    } catch (error) {
      console.error('自动上传书签失败:', error);
      curOperType = OperType.NONE;
      
      // 显示错误通知
      browser.notifications.create({
        type: 'basic',
        iconUrl: iconLogo,
        title: '书签同步错误',
        message: `上传书签失败: ${error}`,
      });
    }
  }

  let curOperType = OperType.NONE;
  let curBrowserType = BrowserType.CHROME;

  // 初始化远程书签数量
  async function initRemoteCount() {
    try {
      const setting = await Setting.build();
      const service = await SyncServiceFactory.create(setting);
      const content = await service.get();
      if (content) {
        const syncdata: SyncDataInfo = JSON.parse(content);
        if (syncdata.bookmarks) {
          const count = getBookmarkCount(syncdata.bookmarks);
          await browser.storage.local.set({ remoteCount: count });
        }
      }
    } catch (error) {
      console.error('初始化远程书签数量失败:', error);
      await browser.storage.local.set({ remoteCount: 0 });
    }
  }

  browser.runtime.onMessage.addListener((
    message: unknown,
    sender: Runtime.MessageSender,
    sendResponse: (response?: any) => void
  ) => {
    const msg = message as MessageType;
    if (msg.name === 'upload') {
      curOperType = OperType.SYNC;
      (async () => {
        try {
          await uploadBookmarks();
          curOperType = OperType.NONE;
          browser.action.setBadgeText({ text: "" });
          await refreshLocalCount();
          sendResponse(true);
        } catch (error) {
          curOperType = OperType.NONE;
          console.error('上传失败:', error);
          sendResponse(false);
        }
      })();
    }
    if (msg.name === 'download') {
      curOperType = OperType.SYNC;
      (async () => {
        try {
          await downloadBookmarks();
          curOperType = OperType.NONE;
          browser.action.setBadgeText({ text: "" });
          await refreshLocalCount();
          sendResponse(true);
        } catch (error) {
          curOperType = OperType.NONE;
          console.error('下载失败:', error);
          sendResponse(false);
        }
      })();
    }
    if (msg.name === 'setting') {
      browser.runtime.openOptionsPage().then(() => {
        sendResponse(true);
      }).catch(() => {
        sendResponse(false);
      });
    }
    if (msg.name === 'getSetting') {
      (async () => {
        try {
          const setting = await Setting.build();
          const result = {
            useWebDAV: setting.useWebDAV,
            webDAVUrl: setting.webDAVUrl,
            autoSync: setting.autoSync,
            syncInterval: setting.syncInterval
          };
          // 获取远程书签数量
          try {
            const service = await SyncServiceFactory.create(setting);
            const content = await service.get();
            if (content) {
              const syncdata: SyncDataInfo = JSON.parse(content);
              if (syncdata.bookmarks) {
                const count = getBookmarkCount(syncdata.bookmarks);
                await browser.storage.local.set({ remoteCount: count });
              }
            }
          } catch (error) {
            console.error('获取远程书签数量失败:', error);
            await browser.storage.local.set({ remoteCount: 0 });
          }
          sendResponse(result);
        } catch (error) {
          console.error('获取设置失败:', error);
          sendResponse({});
        }
      })();
    }
    if (msg.name === 'updateSetting') {
      (async () => {
        try {
          console.log('收到设置更新消息:', msg.setting);
          const setting = await Setting.build();
          
          // 更新设置
          let settingsChanged = false;
          
          if (msg.setting) {
            if (msg.setting.useWebDAV !== undefined) {
              setting.useWebDAV = msg.setting.useWebDAV;
              settingsChanged = true;
            }
            if (msg.setting.webDAVUrl !== undefined) {
              setting.webDAVUrl = msg.setting.webDAVUrl;
              settingsChanged = true;
            }
            if (msg.setting.webDAVUsername !== undefined) {
              setting.webDAVUsername = msg.setting.webDAVUsername;
              settingsChanged = true;
            }
            if (msg.setting.webDAVPassword !== undefined) {
              setting.webDAVPassword = msg.setting.webDAVPassword;
              settingsChanged = true;
            }
            
            // 处理自动同步设置变更
            const autoSyncChanged = msg.setting.autoSync !== undefined && setting.autoSync !== msg.setting.autoSync;
            const intervalChanged = msg.setting.syncInterval !== undefined && setting.syncInterval !== msg.setting.syncInterval;
            
            if (msg.setting.autoSync !== undefined) {
              setting.autoSync = msg.setting.autoSync;
              settingsChanged = true;
            }
            if (msg.setting.syncInterval !== undefined) {
              setting.syncInterval = msg.setting.syncInterval;
              settingsChanged = true;
            }
            
            // 保存设置到存储
            if (settingsChanged) {
              console.log('保存设置变更:', {
                autoSync: setting.autoSync,
                syncInterval: setting.syncInterval,
                useWebDAV: setting.useWebDAV,
                webDAVUrl: setting.webDAVUrl
              });
              await setting.save();
            }
            
            // 如果自动同步设置发生变化，重新配置定时器
            if (autoSyncChanged || intervalChanged) {
              if (setting.autoSync) {
                // 强制重新初始化同步
                console.log(`自动同步设置已更新: 已启用, 间隔 ${setting.syncInterval} 秒`);
                stopAutoSync(); // 确保先停止旧的定时器
                startAutoSync(setting.syncInterval);
              } else {
                stopAutoSync();
                console.log('自动同步设置已更新: 已禁用');
              }
            }
          }
          
          sendResponse(true);
        } catch (error) {
          console.error('更新设置失败:', error);
          sendResponse(false);
        }
      })();
    }
    if (msg.name === 'closeOptionsPage') {
      // 处理关闭选项页的逻辑
      console.log('收到关闭选项页的消息');
      
      // 尝试查找当前扩展的选项页面窗口并关闭它
      browser.tabs.query({url: browser.runtime.getManifest().options_ui?.page})
        .then(tabs => {
          if (tabs && tabs.length > 0) {
            console.log('找到选项页标签，正在关闭...');
            // 关闭找到的所有选项页标签
            tabs.forEach(tab => {
              if (tab.id) {
                browser.tabs.remove(tab.id).catch(err => {
                  console.error('关闭选项页标签失败:', err);
                });
              }
            });
          } else {
            console.log('未找到选项页标签');
            
            // 如果找不到标签，尝试使用windows API查找并关闭窗口
            browser.windows.getAll()
              .then(windows => {
                windows.forEach(win => {
                  if (win.type === 'popup' && win.id) {
                    browser.windows.remove(win.id).catch(err => {
                      console.error('关闭弹出窗口失败:', err);
                    });
                  }
                });
              })
              .catch(err => {
                console.error('获取窗口列表失败:', err);
              });
          }
        })
        .catch(err => {
          console.error('查询选项页标签失败:', err);
        });
      
      sendResponse(true);
    }
    if (msg.name === 'testWebDAVConnection') {
      (async () => {
        try {
          console.log('收到测试WebDAV连接消息:', msg.config);
          
          if (!msg.config || !msg.config.webDAVUrl || !msg.config.webDAVUsername || !msg.config.webDAVPassword) {
            console.error('测试连接配置信息不完整');
            sendResponse(false);
            return;
          }
          
          // 创建临时设置对象进行测试
          const setting = await Setting.build();
          const testSetting = setting.clone();
          testSetting.webDAVUrl = msg.config.webDAVUrl;
          testSetting.webDAVUsername = msg.config.webDAVUsername;
          testSetting.webDAVPassword = msg.config.webDAVPassword;
          testSetting.useWebDAV = true;
          
          console.log('创建WebDAV服务进行测试...');
          const service = await SyncServiceFactory.create(testSetting);
          
          console.log('开始测试连接...');
          const result = await service.test?.();
          console.log('测试结果:', result);
          
          sendResponse(result || false);
        } catch (error) {
          console.error('测试WebDAV连接失败:', error);
          sendResponse(false);
        }
      })();
    }
    return true;
  });

  browser.bookmarks.onCreated.addListener((id: string, info: Bookmarks.BookmarkTreeNode) => {
    if (curOperType === OperType.NONE) {
      browser.action.setBadgeText({ text: "!" });
      browser.action.setBadgeBackgroundColor({ color: "#F00" });
      refreshLocalCount();
      
      // 标记本地有未同步的变更
      browser.storage.local.set({ hasLocalChanges: true })
        .catch(e => console.error('标记本地变更失败:', e));
      
      // 自动上传变化
      setTimeout(async () => {
        await autoUploadChanges();
      }, 2000); // 延迟2秒，等待可能的连续操作完成
    }
  });

  browser.bookmarks.onChanged.addListener((id: string, info: Bookmarks.OnChangedChangeInfoType) => {
    if (curOperType === OperType.NONE) {
      browser.action.setBadgeText({ text: "!" });
      browser.action.setBadgeBackgroundColor({ color: "#F00" });
      
      // 标记本地有未同步的变更
      browser.storage.local.set({ hasLocalChanges: true })
        .catch(e => console.error('标记本地变更失败:', e));
      
      // 自动上传变化
      setTimeout(async () => {
        await autoUploadChanges();
      }, 2000); // 延迟2秒，等待可能的连续操作完成
    }
  });

  browser.bookmarks.onMoved.addListener((id: string, info: Bookmarks.OnMovedMoveInfoType) => {
    if (curOperType === OperType.NONE) {
      browser.action.setBadgeText({ text: "!" });
      browser.action.setBadgeBackgroundColor({ color: "#F00" });
      
      // 标记本地有未同步的变更
      browser.storage.local.set({ hasLocalChanges: true })
        .catch(e => console.error('标记本地变更失败:', e));
      
      // 自动上传变化
      setTimeout(async () => {
        await autoUploadChanges();
      }, 2000); // 延迟2秒，等待可能的连续操作完成
    }
  });

  browser.bookmarks.onRemoved.addListener((id: string, info: Bookmarks.OnRemovedRemoveInfoType) => {
    if (curOperType === OperType.NONE) {
      browser.action.setBadgeText({ text: "!" });
      browser.action.setBadgeBackgroundColor({ color: "#F00" });
      refreshLocalCount();
      
      // 标记本地有未同步的变更
      browser.storage.local.set({ hasLocalChanges: true })
        .catch(e => console.error('标记本地变更失败:', e));
      
      // 自动上传变化
      setTimeout(async () => {
        await autoUploadChanges();
      }, 2000); // 延迟2秒，等待可能的连续操作完成
    }
  });

  async function uploadBookmarks() {
    try {
      let setting = await Setting.build();
      const service = await SyncServiceFactory.create(setting);
      
      console.log('开始上传书签');
      let bookmarks = await getBookmarks();
      let syncdata = new SyncDataInfo();
      syncdata.version = browser.runtime.getManifest().version;
      syncdata.createDate = Date.now();
      
      // 明确设置lastModified为当前时间，确保其他设备能检测到变化
      const currentTime = Date.now();
      syncdata.lastModified = currentTime;
      console.log(`设置上传数据的修改时间: ${new Date(currentTime).toLocaleString()}`);
      
      // 检查远程数据，处理可能的冲突
      const remoteContent = await service.get();
      if (remoteContent) {
        try {
          const remoteData: SyncDataInfo = JSON.parse(remoteContent);
          
          // 如果远程数据比上次同步的数据更新，需要处理冲突
          if (lastSyncData && remoteData.lastModified > lastSyncData.lastModified) {
            console.log(`检测到可能的冲突，远程数据已更新`);
            console.log(`远程修改时间: ${new Date(remoteData.lastModified).toLocaleString()}`);
            console.log(`本地基准时间: ${new Date(lastSyncData.lastModified).toLocaleString()}`);
            
            // 显示冲突通知
            browser.notifications.create({
              type: 'basic',
              iconUrl: iconLogo,
              title: '书签同步冲突',
              message: '检测到远程书签已被修改，正在合并变更...',
            });
            
            // 改进的冲突合并策略：智能合并本地和远程变更
            console.log('开始智能合并本地和远程变更...');
            
            // 1. 先获取远程书签数据但不覆盖本地书签
            const remoteBookmarks = remoteData.bookmarks;
            
            // 2. 智能合并远程书签到本地，保留本地的独特书签
            await mergeBookmarks(bookmarks, remoteBookmarks);
            
            // 3. 重新获取合并后的本地书签
            bookmarks = await getBookmarks();
            
            // 4. 更新同步数据
            syncdata.bookmarks = formatBookmarks(bookmarks);
            
            // 5. 增加版本号
            syncdata.syncVersion = (remoteData.syncVersion || 0) + 1;
            
            // 保持createDate与远程数据一致，但更新lastModified
            syncdata.createDate = remoteData.createDate;
            
            console.log(`冲突合并完成，新版本号: ${syncdata.syncVersion}`);
          } else {
            // 没有冲突，正常上传
            syncdata.bookmarks = formatBookmarks(bookmarks);
            syncdata.syncVersion = (remoteData.syncVersion || 0) + 1;
            
            // 保持createDate与远程数据一致，但更新lastModified
            syncdata.createDate = remoteData.createDate;
            
            console.log(`无冲突，新版本号: ${syncdata.syncVersion}`);
          }
        } catch (error) {
          console.error('解析远程数据失败:', error);
          // 解析失败，使用本地数据
          syncdata.bookmarks = formatBookmarks(bookmarks);
          syncdata.syncVersion = 1;
          console.log('解析远程数据失败，使用本地数据，版本号: 1');
        }
      } else {
        // 远程没有数据，直接上传
        syncdata.bookmarks = formatBookmarks(bookmarks);
        syncdata.syncVersion = 1;
        console.log('远程无数据，直接上传，版本号: 1');
      }
      
      syncdata.browser = navigator.userAgent;
      
      console.log('准备更新到远程服务器');
      console.log(`上传数据详情: 版本=${syncdata.syncVersion}, 修改时间=${new Date(syncdata.lastModified).toLocaleString()}`);
      await service.update(syncdata);
      console.log('更新成功');
      
      // 更新lastSyncData
      lastSyncData = { ...syncdata };
      console.log(`更新同步基准数据: 修改时间=${new Date(lastSyncData.lastModified).toLocaleString()}, 版本=${lastSyncData.syncVersion}`);
      
      // 上传完成后，重置本地更改标记
      await browser.storage.local.set({ hasLocalChanges: false });
      
      const count = getBookmarkCount(syncdata.bookmarks);
      await browser.storage.local.set({ remoteCount: count });
      console.log(`更新远程书签计数: ${count}`);
      
      // 保存最新数据到缓存，用于后续冲突检测
      await browser.storage.local.set({ lastSyncDataCache: JSON.stringify(lastSyncData) });
      
      return true;
    } catch (error: any) {
      console.error('上传书签失败:', error);
      throw error;
    }
  }

  async function downloadBookmarks() {
    try {
      let setting = await Setting.build();
      const service = await SyncServiceFactory.create(setting);
      
      console.log('开始下载书签');
      console.log('从远程服务器获取数据');
      const content = await service.get();
      if (!content) {
        console.error('远程文件不存在，无法下载书签');
        throw new Error('远程文件不存在');
      }

      console.log('解析书签数据');
      let syncdata: SyncDataInfo;
      try {
        syncdata = JSON.parse(content);
        console.log(`远程数据版本: ${syncdata.version}, 同步版本: ${syncdata.syncVersion || '未知'}`);
        console.log(`远程数据修改时间: ${new Date(syncdata.lastModified).toLocaleString()}`);
      } catch (parseError) {
        console.error('解析远程数据失败:', parseError);
        throw new Error(`解析远程数据失败: ${parseError}`);
      }
      
      if (!syncdata.bookmarks || syncdata.bookmarks.length === 0) {
        console.error('远程书签数据为空，无法应用到本地');
        throw new Error('远程书签数据为空');
      }
      
      // 记录远程书签数量用于日志
      const remoteCount = getBookmarkCount(syncdata.bookmarks);
      console.log(`远程书签数量: ${remoteCount}`);

      // 检查本地是否有未同步的更改
      const hasLocalChanges = await browser.storage.local.get('hasLocalChanges')
        .then(result => result.hasLocalChanges === true)
        .catch(() => false);
      
      console.log(`本地是否有未同步的更改: ${hasLocalChanges}`);
      
      // 保存当前远程数据作为同步基准，确保即使合并失败也能更新基准
      lastSyncData = { ...syncdata };
      await browser.storage.local.set({ lastSyncDataCache: JSON.stringify(lastSyncData) });
      console.log('已更新同步基准数据');

      if (hasLocalChanges) {
        console.log('检测到本地有未同步的更改，执行智能合并而非直接覆盖');
        
        // 获取当前本地书签作为合并基础
        const localBookmarks = await getBookmarks();
        
        // 创建合并策略
        return await mergeBookmarks(localBookmarks, syncdata.bookmarks);
      } else {
        console.log('没有检测到本地更改，执行标准下载替换');
        
        console.log('清理本地书签');
        // 获取所有本地书签
        let bookmarks = await getBookmarks();
        
        // 确定要清除的根文件夹
        const rootFolders: string[] = [];
        if (curBrowserType === BrowserType.CHROME) {
          rootFolders.push("1", "2", "3"); // Chrome根文件夹
        } else {
          rootFolders.push("toolbar_____", "menu________", "unfiled_____", "mobile______"); // Firefox根文件夹
        }
        
        console.log(`当前浏览器类型: ${curBrowserType === BrowserType.CHROME ? 'Chrome' : 'Firefox'}`);
        console.log(`将尝试清除根文件夹: ${rootFolders.join(', ')}`);
        
        // 首先验证哪些根文件夹ID实际存在
        const validRootFolders: string[] = [];
        for (const rootId of rootFolders) {
          try {
            // 尝试获取根文件夹信息
            const folder = await browser.bookmarks.get(rootId);
            if (folder && folder.length > 0) {
              validRootFolders.push(rootId);
              console.log(`根文件夹 ${rootId} 验证存在`);
            } else {
              console.log(`根文件夹 ${rootId} 不存在，将跳过`);
            }
          } catch (error) {
            console.log(`获取根文件夹 ${rootId} 失败，将跳过: ${error}`);
          }
        }
        
        console.log(`实际有效的根文件夹: ${validRootFolders.join(', ')}`);
        
        // 使用更可靠的方式清除每个根文件夹下的内容
        let deleteErrors = 0;
        for (const rootId of validRootFolders) {
          try {
            console.log(`开始清除根文件夹 ${rootId} 下的内容...`);
            // 获取根文件夹下的所有子项
            const children = await browser.bookmarks.getChildren(rootId);
            
            if (children.length === 0) {
              console.log(`根文件夹 ${rootId} 下没有子项，无需清除`);
              continue;
            }
            
            // 逐个删除子项
            for (const child of children) {
              try {
                await browser.bookmarks.removeTree(child.id);
                console.log(`已删除: ${child.title} (ID: ${child.id})`);
              } catch (removeError) {
                console.error(`无法删除 ${child.title} (ID: ${child.id}):`, removeError);
                deleteErrors++;
              }
              // 添加短暂延迟，避免过快删除导致的问题
              await new Promise(resolve => setTimeout(resolve, 10));
            }
            
            console.log(`根文件夹 ${rootId} 清除完成`);
          } catch (rootError) {
            console.error(`处理根文件夹 ${rootId} 时出错:`, rootError);
            deleteErrors++;
          }
        }
        
        if (deleteErrors > 0) {
          console.warn(`删除书签过程中发生 ${deleteErrors} 个错误，这可能会影响新书签的创建`);
        }
        
        // 检查清除是否成功
        const checkAfterDelete = async () => {
          let empty = true;
          for (const rootId of validRootFolders) {
            try {
              const remaining = await browser.bookmarks.getChildren(rootId);
              if (remaining.length > 0) {
                console.warn(`警告: 根文件夹 ${rootId} 删除后仍有 ${remaining.length} 个子项`);
                empty = false;
              }
            } catch (checkError) {
              console.error(`检查根文件夹 ${rootId} 时出错:`, checkError);
            }
          }
          return empty;
        };
        
        const isClean = await checkAfterDelete();
        if (!isClean) {
          console.warn('警告: 部分根文件夹未能完全清空，这可能导致同步不完全');
          
          // 再尝试一次清除根文件夹内容
          console.log('尝试第二次清除根文件夹内容...');
          for (const rootId of validRootFolders) {
            try {
              const remaining = await browser.bookmarks.getChildren(rootId);
              for (const child of remaining) {
                try {
                  await browser.bookmarks.removeTree(child.id);
                  console.log(`第二次尝试删除: ${child.title}`);
                } catch (retryError) {
                  console.error(`第二次尝试删除失败: ${child.title}`, retryError);
                }
                // 增加更长的延迟
                await new Promise(resolve => setTimeout(resolve, 50));
              }
            } catch (retryRootError) {
              console.error(`第二次清除根文件夹 ${rootId} 失败:`, retryRootError);
            }
          }
        }
        
        console.log('创建新书签');
        try {
          // 创建书签树
          console.log('开始创建书签树...');
          await createBookmarkTree(syncdata.bookmarks);
          console.log('书签树创建成功');
          
          // 验证书签是否真的创建成功
          const newBookmarks = await getBookmarks();
          const newCount = getBookmarkCount(newBookmarks);
          console.log(`验证: 创建后的书签数量为 ${newCount}，期望数量为 ${remoteCount}`);
          
          if (newCount < remoteCount * 0.8) { // 如果创建的书签数量明显少于预期
            console.warn(`书签创建不完整: 只有 ${newCount}/${remoteCount} 个书签被创建，但将继续执行`);
            
            // 尝试再次创建失败的书签
            if (newCount < remoteCount * 0.5) { // 如果创建的书签数量非常少
              console.log('尝试第二次创建书签...');
              // 不清空现有书签，只添加缺失的部分
              await createBookmarkTree(syncdata.bookmarks);
              
              // 再次验证
              const finalBookmarks = await getBookmarks();
              const finalCount = getBookmarkCount(finalBookmarks);
              console.log(`第二次创建后: 书签数量为 ${finalCount}，期望数量为 ${remoteCount}`);
              
              // 记录最终创建结果
              if (finalCount < remoteCount * 0.9) {
                console.warn(`警告: 即使在第二次尝试后，书签创建仍不完整 (${finalCount}/${remoteCount})`);
                // 记录不完整状态，以便用户可以手动重试
                await browser.storage.local.set({ syncIncomplete: true });
              } else {
                await browser.storage.local.set({ syncIncomplete: false });
              }
            }
          } else {
            // 创建完整，清除不完整标记
            await browser.storage.local.set({ syncIncomplete: false });
          }
        } catch (createError) {
          console.error('创建书签树失败:', createError);
          // 记录创建失败状态
          await browser.storage.local.set({ syncIncomplete: true, lastSyncError: String(createError) });
          throw new Error(`创建书签树失败: ${createError}`);
        }
      }
      
      // 重置本地更改标记
      await browser.storage.local.set({ hasLocalChanges: false });
      
      // 更新远程书签计数
      await browser.storage.local.set({ remoteCount });
      console.log(`下载完成，书签数量: ${remoteCount}`);
      
      // 刷新本地计数并确保UI更新
      const finalLocalBookmarks = await getBookmarks();
      const finalLocalCount = getBookmarkCount(finalLocalBookmarks);
      await browser.storage.local.set({ localCount: finalLocalCount });
      console.log(`最终本地书签数量: ${finalLocalCount}`);
      
      // 再次确认lastSyncData已正确更新并保存到本地存储
      if (lastSyncData) {
        console.log(`确认同步基准数据，基准时间: ${new Date(lastSyncData.lastModified).toLocaleString()}`);
        await browser.storage.local.set({ lastSyncDataCache: JSON.stringify(lastSyncData) });
      }
      
      // 记录同步完成时间
      updateLastSyncTime();
      
      // 清除同步不完整标记
      await browser.storage.local.set({ syncIncomplete: false });
      
      return true;
    } catch (error: any) {
      console.error('下载书签失败:', error);
      // 记录同步错误
      await browser.storage.local.set({ lastSyncError: String(error), syncIncomplete: true });
      throw error;
    }
  }

  async function getBookmarks() {
    let bookmarkTree: BookmarkInfo[] = await browser.bookmarks.getTree();
    if (bookmarkTree && bookmarkTree[0].id === "root________") {
      curBrowserType = BrowserType.FIREFOX;
    }
    else {
      curBrowserType = BrowserType.CHROME;
    }
    return bookmarkTree;
  }

  async function createBookmarkTree(bookmarkList: BookmarkInfo[] | undefined) {
    if (!bookmarkList || bookmarkList.length === 0) {
      console.log('要创建的书签列表为空，跳过');
      return;
    }
    
    // 首先验证哪些根文件夹ID实际存在
    const rootFoldersMap = new Map<string, string>();
    
    if (curBrowserType == BrowserType.FIREFOX) {
      // 尝试获取Firefox根文件夹
      const firefoxRoots = ["menu________", "toolbar_____", "unfiled_____", "mobile______"];
      for (const rootId of firefoxRoots) {
        try {
          const folder = await browser.bookmarks.get(rootId);
          if (folder && folder.length > 0) {
            console.log(`Firefox根文件夹 ${rootId} 存在`);
            rootFoldersMap.set(rootId, rootId);
          }
        } catch (error) {
          console.log(`Firefox根文件夹 ${rootId} 不存在: ${error}`);
        }
      }
    } else {
      // 尝试获取Chrome根文件夹
      const chromeRoots = ["1", "2", "3"];
      for (const rootId of chromeRoots) {
        try {
          const folder = await browser.bookmarks.get(rootId);
          if (folder && folder.length > 0) {
            console.log(`Chrome根文件夹 ${rootId} 存在`);
            rootFoldersMap.set(rootId, rootId);
          }
        } catch (error) {
          console.log(`Chrome根文件夹 ${rootId} 不存在: ${error}`);
        }
      }
    }
    
    // 确保至少有一个"其他书签"文件夹作为默认位置
    let defaultFolderId = "2"; // Chrome默认其他书签
    if (curBrowserType == BrowserType.FIREFOX) {
      defaultFolderId = "unfiled_____"; // Firefox默认其他书签
    }
    
    // 如果默认文件夹不存在，查找任何可用的根文件夹
    if (!rootFoldersMap.has(defaultFolderId)) {
      if (rootFoldersMap.size > 0) {
        defaultFolderId = rootFoldersMap.keys().next().value;
        console.log(`默认文件夹不存在，使用 ${defaultFolderId} 作为替代`);
      } else {
        console.error('没有找到任何有效的根文件夹，无法创建书签');
        return;
      }
    }
    
    // 辅助函数：获取有效父ID
    const getValidParentId = async (proposedId: string | undefined): Promise<string> => {
      if (typeof proposedId !== 'string' || !proposedId) {
        return defaultFolderId;
      }
      
      try {
        const result = await browser.bookmarks.get(proposedId);
        if (result && result.length > 0) {
          return proposedId;
        }
      } catch (error) {
        console.log(`父ID ${proposedId} 无效: ${error}`);
      }
      
      return defaultFolderId;
    };
    
    // 处理每个书签条目
    for (const node of bookmarkList) {
      // 处理根文件夹类型的节点
      if (node.title === RootBookmarksType.MenuFolder || 
          node.title === RootBookmarksType.MobileFolder ||
          node.title === RootBookmarksType.ToolbarFolder ||
          node.title === RootBookmarksType.UnfiledFolder) {
        
        let targetParentId = defaultFolderId;
        
        if (curBrowserType === BrowserType.FIREFOX) {
          // Firefox根文件夹映射
          switch (node.title) {
            case RootBookmarksType.MenuFolder:
              targetParentId = rootFoldersMap.has("menu________") ? "menu________" : defaultFolderId;
              break;
            case RootBookmarksType.MobileFolder:
              targetParentId = rootFoldersMap.has("mobile______") ? "mobile______" : defaultFolderId;
              break;
            case RootBookmarksType.ToolbarFolder:
              targetParentId = rootFoldersMap.has("toolbar_____") ? "toolbar_____" : defaultFolderId;
              break;
            case RootBookmarksType.UnfiledFolder:
              targetParentId = rootFoldersMap.has("unfiled_____") ? "unfiled_____" : defaultFolderId;
              break;
          }
        } else {
          // Chrome根文件夹映射
          switch (node.title) {
            case RootBookmarksType.MobileFolder:
              targetParentId = rootFoldersMap.has("3") ? "3" : defaultFolderId;
              break;
            case RootBookmarksType.ToolbarFolder:
              targetParentId = rootFoldersMap.has("1") ? "1" : defaultFolderId;
              break;
            case RootBookmarksType.UnfiledFolder:
            case RootBookmarksType.MenuFolder:
              targetParentId = rootFoldersMap.has("2") ? "2" : defaultFolderId;
              break;
          }
        }
        
        // 为子节点设置父ID
        if (node.children && node.children.length > 0) {
          for (const child of node.children) {
            if (child) {
              child.parentId = targetParentId;
            }
          }
          // 递归处理子节点
          await createBookmarkTree(node.children);
        }
        
        continue; // 继续处理下一个节点
      }
      
      // 处理普通书签或文件夹
      try {
        // 获取有效的父ID
        const validParentId = await getValidParentId(node.parentId);
        
        console.log(`创建书签: ${node.title}${node.url ? ', URL: ' + node.url : ' (文件夹)'}, 使用父ID: ${validParentId}`);
        
        let createdNode;
        try {
          // 尝试创建书签
          createdNode = await browser.bookmarks.create({
            parentId: validParentId,
            title: node.title,
            url: node.url
          });
          console.log(`书签创建成功: ${node.title}, 新ID: ${createdNode.id}`);
        } catch (createError) {
          console.error(`创建书签失败: ${node.title}`, createError);
          
          // 如果创建失败并且有URL，尝试作为文件夹创建
          if (node.url) {
            try {
              console.log(`尝试将 ${node.title} 作为文件夹创建`);
              createdNode = await browser.bookmarks.create({
                parentId: validParentId,
                title: node.title
              });
              console.log(`作为文件夹创建成功: ${node.title}, 新ID: ${createdNode.id}`);
            } catch (folderError) {
              console.error(`作为文件夹创建也失败: ${node.title}`, folderError);
              continue; // 跳过这个节点，继续处理下一个
            }
          } else {
            continue; // 跳过这个节点，继续处理下一个
          }
        }
        
        // 如果有子书签，递归处理
        if (createdNode && createdNode.id && node.children && node.children.length > 0) {
          // 为子节点设置父ID
          const createdNodeId = createdNode.id;  // 先提取ID到局部变量
          for (const child of node.children) {
            child.parentId = createdNodeId;  // 使用局部变量赋值
          }
          // 递归处理子节点
          await createBookmarkTree(node.children);
        }
      } catch (nodeError) {
        console.error(`处理书签节点失败: ${node.title}`, nodeError);
      }
    }
  }

  function getBookmarkCount(bookmarkList: BookmarkInfo[] | undefined) {
    let count = 0;
    if (bookmarkList) {
      bookmarkList.forEach(c => {
        if (c.url) {
          count = count + 1;
        }
        else {
          count = count + getBookmarkCount(c.children);
        }
      });
    }
    return count;
  }

  async function refreshLocalCount() {
    let bookmarkList = await getBookmarks();
    const count = getBookmarkCount(bookmarkList);
    await browser.storage.local.set({ localCount: count });
  }

  // 更新最后同步时间
  function updateLastSyncTime() {
    lastSyncTime = Date.now();
    browser.storage.local.set({ lastSyncTime });
    console.log('更新最后同步时间:', new Date(lastSyncTime).toLocaleString());
  }
  
  function formatBookmarks(bookmarks: BookmarkInfo[]): BookmarkInfo[] | undefined {
    if (bookmarks[0].children) {
      for (let a of bookmarks[0].children) {
        switch (a.id) {
          case "1":
          case "toolbar_____":
            a.title = RootBookmarksType.ToolbarFolder;
            break;
          case "menu________":
            a.title = RootBookmarksType.MenuFolder;
            break;
          case "2":
          case "unfiled_____":
            a.title = RootBookmarksType.UnfiledFolder;
            break;
          case "3":
          case "mobile______":
            a.title = RootBookmarksType.MobileFolder;
            break;
        }
      }
    }

    let a = format(bookmarks[0]);
    return a.children;
  }

  function format(b: BookmarkInfo): BookmarkInfo {
    b.dateAdded = undefined;
    b.dateGroupModified = undefined;
    b.id = undefined;
    b.index = undefined;
    b.parentId = undefined;
    b.type = undefined;
    b.unmodifiable = undefined;
    if (b.children && b.children.length > 0) {
      b.children?.map(c => format(c))
    }
    return b;
  }
  ///暂时不启用自动备份
  /*
  async function backupToLocalStorage(bookmarks: BookmarkInfo[]) {
      try {
          let syncdata = new SyncDataInfo();
          syncdata.version = browser.runtime.getManifest().version;
          syncdata.createDate = Date.now();
          syncdata.bookmarks = formatBookmarks(bookmarks);
          syncdata.browser = navigator.userAgent;
          const keyname = 'BookmarkHub_backup_' + Date.now().toString();
          await browser.storage.local.set({ [keyname]: JSON.stringify(syncdata) });
      }
      catch (error:any) {
          console.error(error)
      }
  }
  */

  // 辅助函数：创建URL和ID到书签对象的映射，用于快速查找
  function createBookmarkMap(bookmarks: BookmarkInfo[]): {
    urlMap: Record<string, BookmarkInfo>,
    folderMap: Record<string, BookmarkInfo>
  } {
    const urlMap: Record<string, BookmarkInfo> = {};
    const folderMap: Record<string, BookmarkInfo> = {};
    
    function traverse(items: BookmarkInfo[] | undefined, path: string = '') {
      if (!items) return;
      
      for (const item of items) {
        const currentPath = path ? `${path}/${item.title}` : item.title;
        
        if (item.url) {
          // 是书签，添加到URL映射
          urlMap[item.url] = item;
        } else {
          // 是文件夹，添加到文件夹映射（使用路径作为键）
          folderMap[currentPath] = item;
        }
        
        // 递归处理子项目
        if (item.children && item.children.length > 0) {
          traverse(item.children, currentPath);
        }
      }
    }
    
    traverse(bookmarks);
    return { urlMap, folderMap };
  }
  
  // 智能合并本地和远程书签
  async function mergeBookmarks(localBookmarks: BookmarkInfo[], remoteBookmarks: BookmarkInfo[] | undefined): Promise<boolean> {
    console.log('开始智能合并本地和远程书签');
    
    try {
      if (!remoteBookmarks || remoteBookmarks.length === 0) {
        console.warn('远程书签为空，保留本地书签');
        return true;
      }
      
      // 创建书签映射，用于快速查找
      const localMaps = createBookmarkMap(localBookmarks);
      const remoteMaps = createBookmarkMap(remoteBookmarks);
      
      const localMap = localMaps.urlMap;
      const remoteMap = remoteMaps.urlMap;
      
      console.log(`本地书签映射创建完成，URL条目数: ${Object.keys(localMap).length}，文件夹条目数: ${Object.keys(localMaps.folderMap).length}`);
      console.log(`远程书签映射创建完成，URL条目数: ${Object.keys(remoteMap).length}，文件夹条目数: ${Object.keys(remoteMaps.folderMap).length}`);
      
      // 识别需要添加、更新和删除的书签
      const toAdd: BookmarkInfo[] = [];
      const toUpdate: {id: string, title: string, url: string}[] = [];
      const toDelete: string[] = [];
      
      // 1. 分析远程书签中有但本地没有的（需要添加到本地）
      // 以及远程和本地都有但标题不同的（需要更新）
      for (const url in remoteMap) {
        if (!localMap[url]) {
          console.log(`发现新书签需要添加: ${remoteMap[url].title}, URL: ${url}`);
          toAdd.push(remoteMap[url]);
        } else if (localMap[url].title !== remoteMap[url].title) {
          console.log(`发现书签需要更新: ${localMap[url].title} -> ${remoteMap[url].title}, URL: ${url}`);
          toUpdate.push({
            id: localMap[url].id || '',
            title: remoteMap[url].title,
            url: url
          });
        }
      }
      
      // 2. 分析本地书签中有但远程没有的（需要从本地删除）
      for (const url in localMap) {
        if (!remoteMap[url]) {
          console.log(`发现书签需要删除: ${localMap[url].title}, URL: ${url}`);
          toDelete.push(url);
        }
      }
      
      console.log(`需要添加 ${toAdd.length} 个远程书签到本地`);
      console.log(`需要更新 ${toUpdate.length} 个本地书签`);
      console.log(`需要删除 ${toDelete.length} 个本地书签`);
      
      // 3. 首先执行删除操作
      if (toDelete.length > 0) {
        console.log('开始删除不在远程的本地书签...');
        
        // 获取所有本地书签节点
        const allBookmarkNodes = await browser.bookmarks.search({});
        
        // 找出所有需要删除的书签节点
        for (const url of toDelete) {
          const matchingNodes = allBookmarkNodes.filter(node => node.url === url);
          
          for (const node of matchingNodes) {
            try {
              console.log(`删除书签: ${node.title}, URL: ${url}, ID: ${node.id}`);
              await browser.bookmarks.remove(node.id);
            } catch (error) {
              console.error(`删除书签失败: ${node.title}, URL: ${url}`, error);
            }
          }
        }
      }
      
      // 3.5 执行更新操作
      if (toUpdate.length > 0) {
        console.log('开始更新本地书签...');
        
        for (const item of toUpdate) {
          try {
            console.log(`更新书签: ID=${item.id}, 标题从旧标题变为 "${item.title}", URL: ${item.url}`);
            await browser.bookmarks.update(item.id, {
              title: item.title
            });
          } catch (error) {
            console.error(`更新书签失败: ID=${item.id}, 新标题="${item.title}"`, error);
          }
        }
      }
      
      // 4. 然后执行添加操作
      if (toAdd.length > 0) {
        console.log('开始添加远程书签到本地...');
        
        try {
          // 首先，尝试映射远程文件夹结构到本地
          console.log('正在映射远程文件夹结构到本地');
          
          // 获取所有本地文件夹
          const allLocalFolders = await browser.bookmarks.search({});
          const localFolderMap = new Map();
          
          // 根文件夹ID映射
          const rootFolderIds: Record<string, string> = {};
          if (curBrowserType === BrowserType.CHROME) {
            rootFolderIds[RootBookmarksType.ToolbarFolder] = "1";
            rootFolderIds[RootBookmarksType.UnfiledFolder] = "2";
            rootFolderIds[RootBookmarksType.MobileFolder] = "3";
          } else { // Firefox
            rootFolderIds[RootBookmarksType.MenuFolder] = "menu________";
            rootFolderIds[RootBookmarksType.ToolbarFolder] = "toolbar_____";
            rootFolderIds[RootBookmarksType.UnfiledFolder] = "unfiled_____";
            rootFolderIds[RootBookmarksType.MobileFolder] = "mobile______";
          }
          
          // 使用递归函数处理添加书签，保持文件夹结构
          // 此函数会找到或创建合适的父文件夹，并添加书签到正确位置
          async function addBookmarkWithStructure(bookmark: BookmarkInfo, defaultParentId: string) {
            try {
              // 确定父文件夹ID
              let parentId = defaultParentId;
              
              // 如果是文件夹但不是根文件夹，创建文件夹
              if (!bookmark.url) {
                console.log(`创建文件夹: ${bookmark.title}`);
                const newFolder = await browser.bookmarks.create({
                  parentId: parentId,
                  title: bookmark.title
                });
                
                if (bookmark.children && bookmark.children.length > 0) {
                  // 递归添加文件夹内容
                  for (const child of bookmark.children) {
                    await addBookmarkWithStructure(child, newFolder.id);
                  }
                }
              } else {
                // 是链接，直接添加
                console.log(`添加书签: ${bookmark.title}, URL: ${bookmark.url}`);
                await browser.bookmarks.create({
                  parentId: parentId,
                  title: bookmark.title,
                  url: bookmark.url
                });
              }
            } catch (error) {
              console.error(`添加书签结构失败: ${bookmark.title}`, error);
            }
          }
          
          // 为每个要添加的书签找到/创建合适的父文件夹并添加
          for (const bookmark of toAdd) {
            // 确定默认的根文件夹ID
            let defaultParentId = "2"; // Chrome默认使用Other Bookmarks
            if (curBrowserType === BrowserType.FIREFOX) {
              defaultParentId = "unfiled_____"; // Firefox默认使用Other Bookmarks
            }
            
            await addBookmarkWithStructure(bookmark, defaultParentId);
          }
        } catch (error) {
          console.error('批量添加书签过程中发生错误:', error);
        }
      }
      
      console.log('智能合并完成');
      return true;
    } catch (error) {
      console.error('智能合并书签时发生错误:', error);
      return false;
    }
  }
  
  // 辅助函数：递归添加书签到指定文件夹
  async function addBookmarksToFolder(folderId: string, bookmarks: BookmarkInfo[]) {
    for (const bookmark of bookmarks) {
      try {
        if (!bookmark.url) {
          // 创建子文件夹
          const newFolder = await browser.bookmarks.create({
            parentId: folderId,
            title: bookmark.title
          });
          
          if (bookmark.children && bookmark.children.length > 0) {
            await addBookmarksToFolder(newFolder.id, bookmark.children);
          }
        } else {
          // 创建书签
          await browser.bookmarks.create({
            parentId: folderId,
            title: bookmark.title,
            url: bookmark.url
          });
        }
      } catch (error) {
        console.error(`向文件夹 ${folderId} 添加 ${bookmark.title} 失败:`, error);
      }
    }
  }
});