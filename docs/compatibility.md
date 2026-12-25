# Ali Client compatibility matrix

This matrix is the runtime-selection contract. It does not claim that every loader installer or in-game client mod is already implemented.

| Minecraft version | Runtime generation | Initial loader | Java major | Notes |
|---|---|---|---:|---|
| 1.8.9 | Legacy | Forge | 8 | Separate legacy client-mod target; never mix with modern Fabric modules. |
| 1.9–1.13.x | Legacy-compatible | Forge / Vanilla | 8 | Vanilla/Forge runtime track; Ali custom-mod support is not promised yet. |
| 1.14–1.16.5 | Modern | Fabric / Forge / Quilt / Vanilla | 8 | Loader availability depends on published artifacts. |
| 1.17.x | Modern | Fabric / Forge / Quilt / Vanilla | 16 | Version-specific Java runtime. |
| 1.18–1.20.4 | Modern | Fabric / Forge / Quilt / Vanilla | 17 | Version-specific Java runtime. |
| 1.20.5–1.21.x | Modern | Fabric / Forge / Quilt / Vanilla | 21 | NeoForge is exposed from 1.20.1 where supported by that release. |
| 26.1+ | Modern | Vanilla / compatible loaders | 25 | Loader artifact availability must be checked before installation. |

## Runtime rules

- The launcher must read the selected version's Mojang metadata before resolving a real launch command. The Java table above is a compatibility fallback, not a replacement for per-version metadata.
- A requested loader is validated against the version family before any files are downloaded.
- 1.8.9 uses its own Forge-based client-mod artifact and Java 8 runtime. It must not load modern Fabric client modules.
- Modern client mods target Fabric first. Additional loaders require separate compatibility builds or verified loader adapters.
- Offline profiles are not Microsoft accounts and do not provide access to online-mode servers.

## Current boundary

The Rust resolver and unit tests are implemented. The first Vanilla file-preparation command downloads the official client JAR, library artifacts, asset index, and asset objects, verifying SHA-1 hashes where supplied. It does not yet evaluate OS-specific library rules, extract natives, provision Java, install Forge/Fabric/NeoForge/Quilt, authenticate Microsoft accounts, or launch the game. These remain future implementation work and must be tested on Windows before a version is described as playable.


## Full catalog behavior

The desktop app displays all entries returned by Mojang's version manifest, including `release`, `snapshot`, `old_beta`, and `old_alpha`. The UI does not truncate the result list. Mojang's manifest remains the source of truth for future official releases, including 26.4 when it is published.

## Local version administration

- First launch: configure an Owner PIN (8+ characters).
- Owner: grant separate Manager PINs.
- Owner and Managers: add/remove custom metadata entries.
- Owner only: grant Manager access.
- Metadata URLs must use HTTPS. PIN values are not stored in plaintext.
- Custom entries do not claim that a matching installer or runnable game profile exists until the install/launch pipeline is implemented and tested.
\n\n## Initial Vanilla installer\n\nThe desktop version list exposes an Install action for official Mojang manifest entries. Files are cached under the application data directory in `game/`, separated into `versions/`, `libraries/`, and `assets/`. The command rejects unsafe artifact paths and non-HTTPS URLs and verifies SHA-1 digests supplied by Mojang. Custom metadata entries are intentionally excluded from this installer.\n