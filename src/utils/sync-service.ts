import { SyncDataInfo } from './models';
import { Setting } from './setting';
import { WebDAVService } from './webdav-service';

export interface ISyncService {
    get(): Promise<string | null>;
    update(data: SyncDataInfo): Promise<void>;
    test?(): Promise<boolean>;
}

export class SyncServiceFactory {
    static async create(setting: Setting): Promise<ISyncService> {
        return new WebDAVService(
            setting.webDAVUrl,
            setting.webDAVUsername,
            setting.webDAVPassword
        );
    }
} 