export class BookmarkInfo {
    id?: string | undefined = "";
    parentId?: string = "";
    index?: number | undefined;
    url?: string | undefined;
    title: string = "";
    dateAdded?: number | undefined;
    dateGroupModified?: number | undefined;
    unmodifiable?: "managed" | undefined;
    type?: "bookmark" | "folder" | "separator" | undefined;
    children?: BookmarkInfo[] | undefined;
    public constructor(title: string, url?: string, children?: BookmarkInfo[]) {
        this.title = title;
        this.url = url;
        this.children = children;
    }
}
export class SyncDataInfo {
    browser: string = "chrome";
    version: string = "1.0.0";
    createDate: number = Date.now();
    lastModified: number = Date.now(); // 添加最后修改时间，用于冲突检测
    syncVersion: number = 1; // 添加同步版本号，每次更新时递增
    bookmarks: BookmarkInfo[] | undefined = [];
}

export enum BrowserType { FIREFOX, CHROME, EDGE }
export enum OperType {
    NONE = 0,
    SYNC = 1,
    UPLOAD = 2,
    DOWNLOAD = 3
}
export enum RootBookmarksType { MenuFolder = "MenuFolder", ToolbarFolder = "ToolbarFolder", UnfiledFolder = "UnfiledFolder", MobileFolder = "MobileFolder" }
export const rootBookmarks: BookmarkInfo[] = [
    {
        "id": "menu________",//书签菜单
        "parentId": "0",
        "title": RootBookmarksType.MenuFolder,
        children: []
    }, {
        "id": "toolbar_____",//书签工具栏
        "parentId": "0",
        "title": RootBookmarksType.ToolbarFolder,
        children: []
    }, {
        "id": "unfiled_____",//其它书签
        "parentId": "0",
        "title": RootBookmarksType.UnfiledFolder,
        children: []
    }, {
        "id": "mobile______",//移动设备书签
        "parentId": "0",
        "title": RootBookmarksType.MobileFolder,
        children: []
    }];



