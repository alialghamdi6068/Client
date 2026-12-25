export type Page = "home"|"versions"|"mods"|"profiles"|"settings";
export type ProjectKind = "mod"|"shader"|"resourcepack"|"modpack";
export interface Profile {id:string;username:string;uuid:string;created_at:string;account_type:"offline"}
export interface GameVersion {id:string;type:string;url:string;releaseTime:string}
export interface Project {project_id:string;slug:string;title:string;description:string;project_type:string;downloads:number;icon_url?:string;author:string;categories:string[]}
export interface RuntimeProfile { gameVersion: string; generation: string; javaMajor: number; defaultLoader: string; supportedLoaders: string[]; clientModProfile: string }
