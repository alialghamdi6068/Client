import { invoke, isTauri } from "@tauri-apps/api/core";
import type { GameVersion, Profile, Project, ProjectKind, RuntimeProfile } from "../types";

const previewVersions: GameVersion[] = [
  { id: "1.21.11", type: "release", url: "", releaseTime: "2026-12-09T00:00:00Z" },
  { id: "1.21.10", type: "release", url: "", releaseTime: "2026-10-07T00:00:00Z" },
  { id: "1.21.4", type: "release", url: "", releaseTime: "2024-12-03T00:00:00Z" }
];
export const desktop = isTauri();

export async function versions(): Promise<GameVersion[]> {
  return desktop ? invoke<GameVersion[]>("get_game_versions") : previewVersions;
}
export async function profiles(): Promise<Profile[]> {
  return desktop ? invoke<Profile[]>("get_profiles") : JSON.parse(localStorage.getItem("ali-profiles") || "[]") as Profile[];
}
export async function addProfile(username: string): Promise<Profile> {
  if (desktop) return invoke<Profile>("create_profile", { username });
  const profile: Profile = { id: crypto.randomUUID(), username, uuid: crypto.randomUUID(), created_at: new Date().toISOString(), account_type: "offline" };
  localStorage.setItem("ali-profiles", JSON.stringify([...(await profiles()), profile]));
  return profile;
}
export async function deleteProfile(id: string): Promise<void> {
  if (desktop) { await invoke<void>("delete_profile", { id }); return; }
  localStorage.setItem("ali-profiles", JSON.stringify((await profiles()).filter(profile => profile.id !== id)));
}
export async function searchModrinth(query: string, kind: ProjectKind): Promise<Project[]> {
  if (desktop) return invoke<Project[]>("search_modrinth", { query, projectType: kind });
  const params = new URLSearchParams({ query, limit: "24", facets: JSON.stringify([["project_type:" + kind]]) });
  const response = await fetch("https://api.modrinth.com/v2/search?" + params);
  if (!response.ok) throw new Error("Modrinth HTTP " + response.status);
  return (await response.json() as { hits: Project[] }).hits;
}
export async function javaVersion(): Promise<string> {
  return desktop ? invoke<string>("detect_java") : "Preview only";
}

export async function runtimeProfile(version: string, loader: string): Promise<RuntimeProfile> {
  if (desktop) return invoke<RuntimeProfile>("get_runtime_profile", { version, loader });
  const [major, minor, patch = 0] = version.split(/[+-]/)[0].split(".").map(Number);
  if (!Number.isFinite(major) || !Number.isFinite(minor) || (major === 1 && (minor < 8 || (minor === 8 && patch < 9)))) {
    throw new Error("Ali Client supports Minecraft 1.8.9 and newer releases.");
  }
  const preFabric = major === 1 && minor < 14;
  const legacy189 = major === 1 && minor === 8 && patch === 9;
  const supportedLoaders = ["vanilla", "forge", ...(preFabric ? [] : ["fabric", "quilt"]), ...((major > 1 || (major === 1 && (minor > 20 || (minor === 20 && patch >= 1)))) ? ["neoforge"] : [])];
  if (!supportedLoaders.includes(loader)) throw new Error(`Loader '${loader}' is not supported for Minecraft ${version}. Available: ${supportedLoaders.join(", ")}`);
  const javaMajor = major >= 26 ? 25 : major === 1 && minor >= 21 ? 21 : major === 1 && minor === 20 && patch >= 5 ? 21 : major === 1 && minor >= 18 ? 17 : major === 1 && minor === 17 ? 16 : 8;
  const clientModProfile = legacy189 ? "ali-legacy-forge-1.8.9" : preFabric ? "external-loader-mods-only" : ({ fabric: "ali-modern-fabric", forge: "ali-modern-forge", neoforge: "ali-modern-neoforge", quilt: "ali-modern-quilt" } as Record<string, string>)[loader] || "none";
  return { gameVersion: version, generation: legacy189 ? "legacy-1.8.9" : preFabric ? "legacy-pre-fabric" : "modern", javaMajor, defaultLoader: legacy189 || preFabric ? "forge" : "fabric", supportedLoaders, clientModProfile };
}

export async function versionAdminState(): Promise<import("../types").VersionAdminState> {
 if(!desktop) return {ownerConfigured:false,managerCount:0,customVersions:[]};
 return invoke<import("../types").VersionAdminState>("get_version_admin_state");
}
export async function setupVersionOwner(pin:string):Promise<void>{if(!desktop)throw new Error("Use the desktop app for administration.");return invoke<void>("setup_version_owner",{pin});}
export async function grantVersionManager(ownerPin:string,managerPin:string):Promise<void>{if(!desktop)throw new Error("Use the desktop app for administration.");return invoke<void>("grant_version_manager",{ownerPin,managerPin});}
export async function saveCustomVersion(data:{pin:string;id:string;versionType:string;metadataUrl:string;javaMajor:number|null;loader:string}):Promise<import("../types").CustomVersion>{if(!desktop)throw new Error("Use the desktop app for administration.");return invoke<import("../types").CustomVersion>("save_custom_version",data);}
export async function deleteCustomVersion(pin:string,id:string):Promise<void>{if(!desktop)throw new Error("Use the desktop app for administration.");return invoke<void>("delete_custom_version",{pin,id});}

export async function versionAdminState():Promise<import("../types").VersionAdminState>{if(!desktop)return{ownerConfigured:false,managerCount:0,customVersions:[]};return invoke("get_version_admin_state");}
export async function setupVersionOwner(pin:string):Promise<void>{if(!desktop)throw new Error("Use the desktop app for administration.");return invoke("setup_version_owner",{pin});}
export async function grantVersionManager(ownerPin:string,managerPin:string):Promise<void>{if(!desktop)throw new Error("Use the desktop app for administration.");return invoke("grant_version_manager",{ownerPin,managerPin});}
export async function saveCustomVersion(data:{pin:string;id:string;versionType:string;metadataUrl:string;javaMajor:number|null;loader:string}):Promise<import("../types").CustomVersion>{if(!desktop)throw new Error("Use the desktop app for administration.");return invoke("save_custom_version",data);}
export async function deleteCustomVersion(pin:string,id:string):Promise<void>{if(!desktop)throw new Error("Use the desktop app for administration.");return invoke("delete_custom_version",{pin,id});}
