use serde::Serialize;
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all="camelCase")]
pub struct RuntimeProfile { pub game_version:String, pub generation:String, pub java_major:u8, pub default_loader:String, pub supported_loaders:Vec<String>, pub client_mod_profile:String }
fn parse_version(version:&str)->Result<(u32,u32,u32),String>{
 let id=version.trim();
 let normalized=if id.len()>1 && matches!(id.as_bytes()[0],b'a'|b'b') && id.as_bytes()[1].is_ascii_digit(){&id[1..]}else{id};
 let stable=normalized.split(['-','+']).next().unwrap_or_default(); let mut p=stable.split('.');
 let major=p.next().and_then(|v|v.parse().ok()); let minor=p.next().and_then(|v|v.parse().ok()); let patch=p.next().and_then(|v|v.parse().ok()).unwrap_or(0);
 if let (Some(a),Some(b))=(major,minor){return Ok((a,b,patch))}
 let bytes=stable.as_bytes();
 if bytes.len()>=4 && bytes[0..2].iter().all(|b|b.is_ascii_digit()) && bytes[2]==b'w'{return Ok((stable[0..2].parse().unwrap_or(0),0,0))}
 if stable.bytes().any(|b|b.is_ascii_digit()) && stable.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'.'||b==b'-'||b==b'_'){return Ok((0,0,0))}
 Err(format!("Unsupported Minecraft version identifier: {version}"))
}
pub fn resolve_runtime_profile(version:&str,requested_loader:&str)->Result<RuntimeProfile,String>{
 let (major,minor,patch)=parse_version(version)?; let id=version.trim();
 let snapshot=id.as_bytes().get(2)==Some(&b'w') && id.contains('w');
 let legacy=if snapshot { major<19 } else { major<1 || (major==1 && minor<14) };
 let java=if snapshot {if major>=26{25}else if major>=24{21}else if major>=22{17}else if major>=21{16}else{8}} else if major>=26{25}else if major==1&&minor>=21{21}else if major==1&&minor==20&&patch>=5{21}else if major==1&&minor>=18{17}else if major==1&&minor==17{16}else{8};
 let mut loaders=if major==0 { vec!["vanilla".to_string()] } else { vec!["vanilla".to_string(),"forge".to_string()] };
 if !legacy {loaders.extend(["fabric".to_string(),"quilt".to_string()]);}
 if major>1||(major==1&&(minor>20||(minor==20&&patch>=1))){loaders.push("neoforge".to_string());}
 let loader=requested_loader.trim().to_ascii_lowercase();
 if !loaders.iter().any(|v|v==&loader){return Err(format!("Loader '{loader}' is not listed as compatible with Minecraft {version}. Available: {}",loaders.join(", ")))}
 let (generation,default_loader,profile)=if snapshot{("snapshot","vanilla","snapshot-vanilla")}else if major==0{("classic","vanilla","vanilla-only")}else if major==1&&minor==8&&patch==9{("legacy-1.8.9","forge","ali-legacy-forge-1.8.9")}else if legacy{("legacy","forge","external-loader-mods-only")}else{let p=match loader.as_str(){"fabric"=>"ali-modern-fabric","forge"=>"ali-modern-forge","neoforge"=>"ali-modern-neoforge","quilt"=>"ali-modern-quilt",_=>"none"};("modern","fabric",p)};
 Ok(RuntimeProfile{game_version:version.into(),generation:generation.into(),java_major:java,default_loader:default_loader.into(),supported_loaders:loaders,client_mod_profile:profile.into()})
}
#[cfg(test)] mod tests{
 use super::resolve_runtime_profile;
 #[test] fn legacy_189_profile(){let p=resolve_runtime_profile("1.8.9","forge").unwrap();assert_eq!(p.generation,"legacy-1.8.9");assert_eq!(p.java_major,8);}
 #[test] fn classic_and_old_release_beta_versions_resolve(){assert_eq!(resolve_runtime_profile("c0.0.11a","vanilla").unwrap().generation,"classic");assert!(resolve_runtime_profile("c0.0.11a","forge").is_err());assert_eq!(resolve_runtime_profile("1.2.5","vanilla").unwrap().java_major,8);assert_eq!(resolve_runtime_profile("b1.7.3","vanilla").unwrap().generation,"legacy");assert_eq!(resolve_runtime_profile("a1.2.6","vanilla").unwrap().generation,"legacy");}
 #[test] fn modern_and_future_versions_resolve(){assert_eq!(resolve_runtime_profile("1.21.11","fabric").unwrap().java_major,21);assert_eq!(resolve_runtime_profile("1.20.1","forge").unwrap().client_mod_profile,"ali-modern-forge");assert_eq!(resolve_runtime_profile("26.4","vanilla").unwrap().java_major,25);}
 #[test] fn historical_snapshot_uses_legacy_loaders(){assert!(resolve_runtime_profile("13w24a","fabric").is_err());}
 #[test] fn snapshot_resolves(){let p=resolve_runtime_profile("26w04a","vanilla").unwrap();assert_eq!(p.generation,"snapshot");assert_eq!(p.java_major,25);}
 #[test] fn neoforge_is_rejected_too_early(){assert!(resolve_runtime_profile("1.19.4","neoforge").is_err());}
 #[test] fn fabric_not_available_on_legacy(){assert!(resolve_runtime_profile("1.8.9","fabric").is_err());}
 #[test] fn malformed_is_rejected(){assert!(resolve_runtime_profile("latest","vanilla").is_err());}
}