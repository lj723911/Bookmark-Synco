import OptionsSync from 'webext-options-sync';

export interface SettingData {
    useWebDAV: boolean;
    webDAVUrl: string;
    webDAVUsername: string;
    webDAVPassword: string;
    autoSync: boolean; // 是否启用自动同步
    syncInterval: number; // 同步间隔（分钟）
    [key: string]: string | boolean | number;
}

export const DefaultSetting: SettingData = {
    useWebDAV: false,
    webDAVUrl: '',
    webDAVUsername: '',
    webDAVPassword: '',
    autoSync: false,
    syncInterval: 1,
};

export class Setting {
    private data: SettingData;
    private static instance: Setting;
    private static sync: OptionsSync<SettingData>;

    private constructor(data?: Partial<SettingData>) {
        this.data = Object.assign({
            useWebDAV: false,
            webDAVUrl: '',
            webDAVUsername: '',
            webDAVPassword: '',
            autoSync: false,
            syncInterval: 1,
        }, data);
    }

    public static async build(): Promise<Setting> {
        if (!Setting.sync) {
            Setting.sync = new OptionsSync({
                defaults: {
                    useWebDAV: false,
                    useLocal: true,
                    webDAVUrl: '',
                    webDAVUsername: '',
                    webDAVPassword: '',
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

    get useWebDAV(): boolean { return this.data.useWebDAV; }
    set useWebDAV(value: boolean) { this.data.useWebDAV = value; }

    get webDAVUrl(): string { return this.data.webDAVUrl; }
    set webDAVUrl(value: string) { this.data.webDAVUrl = value; }

    get webDAVUsername(): string { return this.data.webDAVUsername; }
    set webDAVUsername(value: string) { this.data.webDAVUsername = value; }

    get webDAVPassword(): string { return this.data.webDAVPassword; }
    set webDAVPassword(value: string) { this.data.webDAVPassword = value; }

    get autoSync(): boolean { return this.data.autoSync; }
    set autoSync(value: boolean) { this.data.autoSync = value; }

    get syncInterval(): number { return this.data.syncInterval; }
    set syncInterval(value: number) { this.data.syncInterval = value; }
}
