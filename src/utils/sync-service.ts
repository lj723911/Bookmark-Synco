import { SyncDataInfo } from './models';
import { Setting, StorageProvider } from './setting';
import { WebDAVService } from './webdav-service';
import { GoogleDriveService } from './google-drive-service';

export interface ISyncService {
    get(): Promise<string | null>;
    update(data: SyncDataInfo): Promise<void>;
    test?(): Promise<boolean>;
}

export class SyncServiceFactory {
    static async create(setting: Setting): Promise<ISyncService> {
        switch (setting.storageProvider) {
            case 'webdav':
                return new WebDAVService(
                    setting.webDAVUrl,
                    setting.webDAVUsername,
                    setting.webDAVPassword
                );
            case 'googledrive':
                return new GoogleDriveService(setting.googleDriveToken);
            case 'onecloud':
                // TODO: 实现 OneCloud 服务
                throw new Error('OneCloud 服务暂未实现');
            default:
                throw new Error(`不支持的存储提供商: ${setting.storageProvider}`);
        }
    }
}