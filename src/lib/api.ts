import {invoke,isTauri} from "@tauri-apps/api/core";
import type {GameVersion,Profile,Project,ProjectKind} from "../types";
const previewVersions:GameVersion[]=[{id:"1.21.11",type:"release",url:"",releaseTime:"2026-12-09T00:00:00Z"},{id:"1.21.10",type:"release",url:"",releaseTime:"2026-10-07T00:00:00Z"},{id:"1.21.4",type:"release",url:"",releaseTime:"2024-12-03T00:00:00Z"}];
export const desktop=isTauri();
export async function versions():Promise<GameVersion[]>{return desktop?invoke("get_game_versions"):previewVersions}
export async function profiles():Promise<Profile[]>{return desktop?invoke("get_profiles"):JSON.parse(localStorage.getItem("ali-profiles")||"[]")}
export async function addProfile(username:string):Promise<Profile>{
 if(desktop)return invoke("create_profile",{username});
 const p:Profile={id:crypto.randomUUID(),username,uuid:crypto.randomUUID(),created_at:new Date().toISOString(),account_type:"offline"};
 localStorage.setItem("ali-profiles",JSON.stringify([...(await profiles()),p]));return p;
}
export async function deleteProfile(id:string):Promise<void>{
 if(desktop){await invoke("delete_profile",{id});return}
 localStorage.setItem("ali-profiles",JSON.stringify((await profiles()).filter(p=>p.id!==id)));
}
export async function searchModrinth(query:string,kind:ProjectKind):Promise<Project[]>{
 if(desktop)return invoke("search_modrinth",{query,projectType:kind});
 const params=new URLSearchParams({query,limit:"24",facets:JSON.stringify([["project_type:"+kind]])});
 const r=await fetch("https://api.modrinth.com/v2/search?"+params);if(!r.ok)throw new Error("Modrinth HTTP "+r.status);return (await r.json()).hits;
}
export async function javaVersion():Promise<string>{return desktop?invoke("detect_java"):"Preview only"}
