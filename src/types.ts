export type Page = "home"|"versions"|"mods"|"profiles"|"settings";
export type ProjectKind = "mod"|"shader"|"resourcepack"|"modpack";
export interface Profile {id:string;username:string;uuid:string;created_at:string;account_type:"offline"}
export interface GameVersion {id:string;type:string;url:string;releaseTime:string;custom?:boolean;metadataUrl?:string;javaMajor?:number;loader?:string}
export interface CustomVersion {id:string;versionType:string;metadataUrl:string;javaMajor:number|null;loader:string;createdAt:string}
export interface VersionAdminState {ownerConfigured:boolean;managerCount:number;customVersions:CustomVersion[]}
export interface Project {project_id:string;slug:string;title:string;description:string;project_type:string;downloads:number;icon_url?:string;author:string;categories:string[]}
export interface RuntimeProfile { gameVersion: string; generation: string; javaMajor: number; defaultLoader: string; supportedLoaders: string[]; clientModProfile: string }

export interface InstallResult { version:string; gameDirectory:string; clientJar:string; librariesDownloaded:number; assetsDownloaded:number; assetIndex:string; status:string }
