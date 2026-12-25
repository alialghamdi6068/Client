# Ali Client

A Windows-first Minecraft Java launcher built with Tauri 2, Rust, React and TypeScript.

## Current status
This is the initial development foundation. It includes the desktop UI, local offline profiles, Mojang version-manifest browsing, Modrinth project search, Java detection, and CI. The full Minecraft installation and game-launch pipeline and official Microsoft/Xbox/Minecraft authentication are not implemented yet; this repository does not claim those systems are complete.

Offline profiles are local identities only. They do not bypass Minecraft ownership checks or authenticate with online-mode servers. Microsoft sign-in must use an app registration owned by this project; never reuse another launcher's client ID.

## Requirements
- Windows 10/11 x64
- Node.js 20+
- Rust stable
- Microsoft C++ Build Tools and WebView2 runtime

## Run
```bash
npm install
npm run tauri dev
```
Frontend preview: `npm run dev`
Production build: `npm run tauri build`
