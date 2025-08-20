import OptionsSync from 'webext-options-sync';

export type StorageProvider = 'webdav' | 'googledrive' | 'onecloud';

export interface SettingData {
    storageProvider: StorageProvider;
    useWebDAV: boolean;
    webDAVUrl: string;
    webDAVUsername: string;
    webDAVPassword: string;
    googleDriveToken: string;
    googleDriveUserEmail: string;
    autoSync: boolean; // 是否启用自动同步
    syncInterval: number; // 同步间隔（分钟）
    [key: string]: string | boolean | number;
}

export const DefaultSetting: SettingData = {
    storageProvider: 'webdav',
    useWebDAV: false,
    webDAVUrl: '',
    webDAVUsername: '',
    webDAVPassword: '',
    googleDriveToken: '',
    googleDriveUserEmail: '',
    autoSync: false,
    syncInterval: 1,
};

export class Setting {
    private data: SettingData;
    private static instance: Setting;
    private static sync: OptionsSync<SettingData>;

    private constructor(data?: Partial<SettingData>) {
        this.data = Object.assign({
            storageProvider: 'webdav' as StorageProvider,
            useWebDAV: false,
            webDAVUrl: '',
            webDAVUsername: '',
            webDAVPassword: '',
            googleDriveToken: '',
            googleDriveUserEmail: '',
            autoSync: false,
            syncInterval: 1,
        }, data);
    }

    public static async build(): Promise<Setting> {
        if (!Setting.sync) {
            Setting.sync = new OptionsSync({
                defaults: {
                    storageProvider: 'webdav' as StorageProvider,
                    useWebDAV: false,
                    useLocal: true,
                    webDAVUrl: '',
                    webDAVUsername: '',
                    webDAVPassword: '',
                    googleDriveToken: '',
                    googleDriveUserEmail: '',
                    localPath: '',
                    autoSync: false,
                    syncInterval: 10
                },
                migrations: [
                    OptionsSync.migrations.removeUnused
                ],
                logging: true
            });
        }
        if (!Setting.instance) {
            Setting.instance = new Setting();
            Setting.instance.data = await Setting.sync.getAll();
        }
        return Setting.instance;
    }

    public async save(): Promise<void> {
        await Setting.sync.set(this.data);
        // 保存后刷新单例实例，确保后续读取到最新数据
        Setting.instance.data = await Setting.sync.getAll();
    }

    public clone(): Setting {
        const newSetting = new Setting();
        newSetting.data = { ...this.data };
        return newSetting;
    }

    get storageProvider(): StorageProvider { return this.data.storageProvider; }
    set storageProvider(value: StorageProvider) { this.data.storageProvider = value; }

    get useWebDAV(): boolean { return this.data.useWebDAV; }
    set useWebDAV(value: boolean) { this.data.useWebDAV = value; }

    get webDAVUrl(): string { return this.data.webDAVUrl; }
    set webDAVUrl(value: string) { this.data.webDAVUrl = value; }

    get webDAVUsername(): string { return this.data.webDAVUsername; }
    set webDAVUsername(value: string) { this.data.webDAVUsername = value; }

    get webDAVPassword(): string { return this.data.webDAVPassword; }
    set webDAVPassword(value: string) { this.data.webDAVPassword = value; }

    get googleDriveToken(): string { return this.data.googleDriveToken; }
    set googleDriveToken(value: string) { this.data.googleDriveToken = value; }

    get googleDriveUserEmail(): string { return this.data.googleDriveUserEmail; }
    set googleDriveUserEmail(value: string) { this.data.googleDriveUserEmail = value; }

    get autoSync(): boolean { return this.data.autoSync; }
    set autoSync(value: boolean) { this.data.autoSync = value; }

    get syncInterval(): number { return this.data.syncInterval; }
    set syncInterval(value: number) { this.data.syncInterval = value; }

    // 检查当前选择的存储提供商配置是否完整
    hasCompleteProviderConfig(): boolean {
        switch (this.storageProvider) {
            case 'webdav':
                return !!(this.webDAVUrl && this.webDAVUsername && this.webDAVPassword);
            case 'googledrive':
                return !!(this.googleDriveToken && this.googleDriveUserEmail);
            case 'onecloud':
                // TODO: 添加OneCloud配置验证
                return false;
            default:
                return false;
        }
    }
}
