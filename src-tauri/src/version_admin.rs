use serde::{Deserialize,Serialize};
use sha2::{Digest,Sha256};
use std::{fs,path::PathBuf};
use tauri::Manager;
#[derive(Debug,Clone,Serialize,Deserialize)]
#[serde(rename_all="camelCase")]
pub struct CustomVersion{pub id:String,pub version_type:String,pub metadata_url:String,pub java_major:Option<u8>,pub loader:String,pub created_at:String}
#[derive(Debug,Default,Serialize,Deserialize)]
#[serde(rename_all="camelCase")]
struct Store{owner_pin_hash:Option<String>,manager_pin_hashes:Vec<String>,custom_versions:Vec<CustomVersion>}
#[derive(Debug,Serialize)]
#[serde(rename_all="camelCase")]
pub struct State{pub owner_configured:bool,pub manager_count:usize,pub custom_versions:Vec<CustomVersion>}
fn path(app:&tauri::AppHandle)->Result<PathBuf,String>{let d=app.path().app_data_dir().map_err(|e|e.to_string())?;fs::create_dir_all(&d).map_err(|e|e.to_string())?;Ok(d.join("version-admin.json"))}
fn read(app:&tauri::AppHandle)->Result<Store,String>{let p=path(app)?;if !p.exists(){return Ok(Store::default())}serde_json::from_slice(&fs::read(p).map_err(|e|e.to_string())?).map_err(|e|e.to_string())}
fn write(app:&tauri::AppHandle,s:&Store)->Result<(),String>{let p=path(app)?;let t=p.with_extension("tmp");fs::write(&t,serde_json::to_vec_pretty(s).map_err(|e|e.to_string())?).map_err(|e|e.to_string())?;if p.exists(){fs::remove_file(&p).map_err(|e|e.to_string())?;}fs::rename(t,p).map_err(|e|e.to_string())}
fn hash(pin:&str)->String{format!("{:x}",Sha256::digest(format!("AliClient::VersionManager::v1::{pin}").as_bytes()))}
fn valid(pin:&str)->bool{(8..=128).contains(&pin.len())}
fn owner(s:&Store,p:&str)->bool{s.owner_pin_hash.as_deref()==Some(hash(p).as_str())}
fn manager(s:&Store,p:&str)->bool{let h=hash(p);owner(s,p)||s.manager_pin_hashes.iter().any(|v|v==&h)}
#[tauri::command] pub fn get_version_admin_state(app:tauri::AppHandle)->Result<State,String>{let s=read(&app)?;Ok(State{owner_configured:s.owner_pin_hash.is_some(),manager_count:s.manager_pin_hashes.len(),custom_versions:s.custom_versions})}
#[tauri::command] pub fn setup_version_owner(app:tauri::AppHandle,pin:String)->Result<(),String>{if !valid(&pin){return Err("PIN must contain at least 8 characters.".into())}let mut s=read(&app)?;if s.owner_pin_hash.is_some(){return Err("Owner security is already configured.".into())}s.owner_pin_hash=Some(hash(&pin));write(&app,&s)}
#[tauri::command] pub fn grant_version_manager(app:tauri::AppHandle,owner_pin:String,manager_pin:String)->Result<(),String>{if !valid(&manager_pin){return Err("Manager PIN must contain at least 8 characters.".into())}let mut s=read(&app)?;if !owner(&s,&owner_pin){return Err("Only the Owner can grant Manager access.".into())}let h=hash(&manager_pin);if s.owner_pin_hash.as_deref()==Some(h.as_str()){return Err("Manager PIN must differ from the Owner PIN.".into())}if !s.manager_pin_hashes.contains(&h){s.manager_pin_hashes.push(h)}write(&app,&s)}
#[tauri::command] pub fn save_custom_version(app:tauri::AppHandle,pin:String,id:String,version_type:String,metadata_url:String,java_major:Option<u8>,loader:String)->Result<CustomVersion,String>{
 let mut s=read(&app)?;if !manager(&s,&pin){return Err("Manager permission is required.".into())}
 let id=id.trim().to_string();let re=regex::Regex::new(r"^[A-Za-z0-9._+-]{1,48}$").map_err(|e|e.to_string())?;if !re.is_match(&id){return Err("Version ID contains unsupported characters.".into())}
 if !["custom","release","snapshot","old_beta","old_alpha"].contains(&version_type.as_str()){return Err("Invalid version category.".into())}
 let url=reqwest::Url::parse(&metadata_url).map_err(|_|"Metadata URL is invalid.")?;if url.scheme()!="https"{return Err("Metadata URL must use HTTPS.".into())}
 if let Some(j)=java_major{if !(8..=99).contains(&j){return Err("Java major must be between 8 and 99.".into())}}
 let loader=loader.to_ascii_lowercase();if !["vanilla","forge","fabric","quilt","neoforge"].contains(&loader.as_str()){return Err("Unsupported loader.".into())}
 if s.custom_versions.iter().any(|v|v.id.eq_ignore_ascii_case(&id)){return Err("That custom version ID already exists.".into())}
 let v=CustomVersion{id,version_type,metadata_url:url.to_string(),java_major,loader,created_at:format!("{:?}",std::time::SystemTime::now())};s.custom_versions.push(v.clone());write(&app,&s)?;Ok(v)
}
#[tauri::command] pub fn delete_custom_version(app:tauri::AppHandle,pin:String,id:String)->Result<(),String>{let mut s=read(&app)?;if !manager(&s,&pin){return Err("Manager permission is required.".into())}let n=s.custom_versions.len();s.custom_versions.retain(|v|v.id!=id);if n==s.custom_versions.len(){return Err("Custom version was not found.".into())}write(&app,&s)}

#[tauri::command]
pub fn revoke_version_manager(app:tauri::AppHandle,owner_pin:String,manager_pin:String)->Result<(),String>{
 let mut s=read(&app)?;
 if !owner(&s,&owner_pin){return Err("Only the Owner can revoke Manager access.".into())}
 let target=hash(&manager_pin);
 let before=s.manager_pin_hashes.len();
 s.manager_pin_hashes.retain(|v|v!=&target);
 if before==s.manager_pin_hashes.len(){return Err("That Manager PIN was not found.".into())}
 write(&app,&s)
}
