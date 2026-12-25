# Ali Client

A Windows-first Minecraft Java launcher and in-game client built with Tauri 2, Rust, React and TypeScript.

## Supported game generations

Ali Client is designed around two separate compatibility tracks:

- **Legacy 1.8.9:** dedicated Forge profile, Java 8 runtime, and a separate legacy client-mod implementation.
- **Modern releases:** independent modern runtime profile with Fabric as the initial client-mod target. Forge and Quilt are available where the selected Minecraft version supports them; NeoForge is offered from 1.20.1 onward.
- Runtime selection validates the requested Minecraft version and loader before a launch profile can be prepared.

Java requirements are selected per game generation: Java 8 for 1.8.9 and older supported releases, Java 16 for 1.17, Java 17 for 1.18–1.20.4, Java 21 for 1.20.5–1.21.x, and Java 25 for 26.1+.

See [docs/compatibility.md](docs/compatibility.md) for the current matrix and implementation boundaries.

## Current implementation status

Implemented foundation:
- Desktop UI and Tauri/Rust bridge.
- Mojang version-manifest browsing.
- Local offline profiles.
- Modrinth project search.
- Java detection.
- Runtime compatibility resolver for legacy and modern game generations, with Rust unit tests.

Not implemented yet:
- Microsoft/Xbox/Minecraft OAuth and secure token storage.
- Downloading and verifying game assets, libraries, and client jars.
- Installing Forge/Fabric/NeoForge/Quilt automatically.
- Launching a complete game process.
- Ali in-game Java mod modules, HUD editor, and cosmetics.

Offline profiles are local identities only. They do not bypass Minecraft ownership checks or authenticate with online-mode servers. Microsoft sign-in must use an app registration owned by this project; never reuse another launcher's client ID.

## Requirements

- Windows 10/11 x64
- Node.js 20+
- Rust stable
- Microsoft C++ Build Tools and WebView2 runtime

## Run

\`\`\`bash
npm install
npm run tauri dev
\`\`\`

Frontend preview: \`npm run dev\`  
Production build: \`npm run tauri build\`


## Complete version catalog and version managers

Ali Client reads the complete Mojang Java version manifest instead of limiting the catalog to the newest 100 entries. The catalog includes release, snapshot, old beta, and old alpha entries published in the manifest; newly published entries appear after refreshing the manifest. A future release such as 26.4 appears when Mojang publishes it.

The Settings page contains local Version Administration. On first use, the device owner creates an Owner PIN (minimum 8 characters). The Owner can grant separate Manager PINs. Owner and Managers can add or remove custom version metadata entries; only the Owner can grant Manager access. PINs are stored as hashes in the app data directory, not in the repository. Custom metadata URLs must use HTTPS.

The current Install action downloads official Vanilla client JARs, library artifacts, and asset objects for a selected manifest version and verifies SHA-1 values when Mojang provides them. This is an initial file-preparation stage, not a complete playable installation: native extraction, OS-specific library rule evaluation, Java runtime provisioning, loader installers, Microsoft authentication, and process launching are not implemented yet. Custom metadata entries are still catalog-only and are not passed to the official Mojang installer.
