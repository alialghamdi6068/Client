use serde::Serialize;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct RuntimeProfile {
    pub game_version: String,
    pub generation: String,
    pub java_major: u8,
    pub default_loader: String,
    pub supported_loaders: Vec<String>,
    pub client_mod_profile: String,
}

fn parse_version(version: &str) -> Result<(u32, u32, u32), String> {
    let stable = version.split(['-', '+']).next().unwrap_or_default();
    let mut parts = stable.split('.');
    let major = parts.next().and_then(|v| v.parse().ok());
    let minor = parts.next().and_then(|v| v.parse().ok());
    let patch = parts.next().and_then(|v| v.parse().ok()).unwrap_or(0);
    match (major, minor) {
        (Some(major), Some(minor)) => Ok((major, minor, patch)),
        _ => Err(format!("Unsupported Minecraft version identifier: {version}")),
    }
}

pub fn resolve_runtime_profile(version: &str, requested_loader: &str) -> Result<RuntimeProfile, String> {
    let (major, minor, patch) = parse_version(version)?;
    if (major == 1 && minor < 8) || (major == 1 && minor == 8 && patch < 9) {
        return Err("Ali Client supports Minecraft 1.8.9 and newer releases.".into());
    }

    let legacy_189 = major == 1 && minor == 8 && patch == 9;
    let pre_fabric = major == 1 && minor < 14;
    let java_major = if major >= 26 {
        25
    } else if major == 1 && minor >= 21 {
        21
    } else if major == 1 && minor == 20 && patch >= 5 {
        21
    } else if major == 1 && minor >= 18 {
        17
    } else if major == 1 && minor == 17 {
        16
    } else {
        8
    };

    let mut supported_loaders = vec!["vanilla".to_string(), "forge".to_string()];
    if !pre_fabric {
        supported_loaders.extend(["fabric".to_string(), "quilt".to_string()]);
    }
    if major > 1 || (major == 1 && (minor > 20 || (minor == 20 && patch >= 1))) {
        supported_loaders.push("neoforge".to_string());
    }

    let loader = requested_loader.trim().to_ascii_lowercase();
    if !supported_loaders.iter().any(|candidate| candidate == &loader) {
        return Err(format!(
            "Loader '{loader}' is not supported for Minecraft {version}. Available loaders: {}",
            supported_loaders.join(", ")
        ));
    }

    let (generation, default_loader, client_mod_profile) = if legacy_189 {
        ("legacy-1.8.9", "forge", "ali-legacy-forge-1.8.9")
    } else if pre_fabric {
        ("legacy-pre-fabric", "forge", "external-loader-mods-only")
    } else {
        let profile = match loader.as_str() {
            "fabric" => "ali-modern-fabric",
            "forge" => "ali-modern-forge",
            "neoforge" => "ali-modern-neoforge",
            "quilt" => "ali-modern-quilt",
            _ => "none",
        };
        ("modern", "fabric", profile)
    };

    Ok(RuntimeProfile {
        game_version: version.to_string(),
        generation: generation.to_string(),
        java_major,
        default_loader: default_loader.to_string(),
        supported_loaders,
        client_mod_profile: client_mod_profile.to_string(),
    })
}

#[cfg(test)]
mod tests {
    use super::resolve_runtime_profile;

    #[test]
    fn legacy_189_uses_its_own_forge_profile_and_java_8() {
        let profile = resolve_runtime_profile("1.8.9", "forge").unwrap();
        assert_eq!(profile.generation, "legacy-1.8.9");
        assert_eq!(profile.java_major, 8);
        assert_eq!(profile.client_mod_profile, "ali-legacy-forge-1.8.9");
    }

    #[test]
    fn modern_fabric_uses_the_modern_profile_and_java_21() {
        let profile = resolve_runtime_profile("1.21.11", "fabric").unwrap();
        assert_eq!(profile.generation, "modern");
        assert_eq!(profile.java_major, 21);
        assert_eq!(profile.client_mod_profile, "ali-modern-fabric");
    }

    #[test]
    fn modern_forge_gets_a_separate_mod_profile() {
        let profile = resolve_runtime_profile("1.20.1", "forge").unwrap();
        assert_eq!(profile.client_mod_profile, "ali-modern-forge");
        assert_eq!(profile.java_major, 17);
    }

    #[test]
    fn neoforge_is_rejected_before_its_supported_version() {
        assert!(resolve_runtime_profile("1.19.4", "neoforge").is_err());
    }

    #[test]
    fn fabric_is_not_offered_for_legacy_189() {
        assert!(resolve_runtime_profile("1.8.9", "fabric").is_err());
    }

    #[test]
    fn versions_older_than_189_are_rejected() {
        assert!(resolve_runtime_profile("1.8.8", "vanilla").is_err());
    }

    #[test]
    fn malformed_versions_are_rejected() {
        assert!(resolve_runtime_profile("latest", "vanilla").is_err());
    }
}
