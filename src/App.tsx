import { useEffect, useState } from "react";
import {
  Activity, ArrowUpRight, Blocks, Check, ChevronDown,
  ChevronRight, CircleHelp, Command, Cpu, Download, Gamepad2, HardDrive,
  Home, Layers3, LoaderCircle, Monitor, Plus, Search, Settings, ShieldCheck,
  Sparkles, Trash2, UserRound, WandSparkles, Zap, Shield
} from "lucide-react";
import { addProfile, deleteProfile, desktop, javaVersion, profiles, runtimeProfile, searchModrinth, versions, versionAdminState, setupVersionOwner, grantVersionManager, revokeVersionManager, saveCustomVersion, deleteCustomVersion, installVanillaVersion } from "./lib/api";
import type { GameVersion, Page, Profile, Project, ProjectKind, RuntimeProfile, VersionAdminState } from "./types";

const nav: { id: Page; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "versions", label: "Game versions", icon: Layers3 },
  { id: "mods", label: "Mod library", icon: Blocks },
  { id: "profiles", label: "Accounts", icon: UserRound },
  { id: "settings", label: "Settings", icon: Settings }
];

export default function App() {
  const [page, setPage] = useState<Page>("home");
  const [gameVersions, setGameVersions] = useState<GameVersion[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [selected, setSelected] = useState("");
  const [java, setJava] = useState("Checking…");
  const [message, setMessage] = useState("All systems ready");
  const [ram, setRam] = useState(4);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<ProjectKind>("mod");
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(false);
  const [username, setUsername] = useState("");
  const [modal, setModal] = useState(false);
  const [filter, setFilter] = useState("release");
  const [loader, setLoader] = useState("fabric");
  const [runtimeInfo, setRuntimeInfo] = useState<RuntimeProfile | null>(null);
  const [runtimeLoading, setRuntimeLoading] = useState(false);\n  const [installingVersion, setInstallingVersion] = useState("");\n  const [installResult, setInstallResult] = useState("");
  const [versionAdmin, setVersionAdmin] = useState<VersionAdminState>({ownerConfigured:false,managerCount:0,customVersions:[]});
  const [versionQuery,setVersionQuery]=useState("");
  const [ownerPin,setOwnerPin]=useState("");
  const [newManagerPin,setNewManagerPin]=useState("");
  const [revokeManagerPin,setRevokeManagerPin]=useState("");
  const [adminPin,setAdminPin]=useState("");
  const [customId,setCustomId]=useState("");
  const [customType,setCustomType]=useState("custom");
  const [customUrl,setCustomUrl]=useState("");
  const [customJava,setCustomJava]=useState("21");
  const [customLoader,setCustomLoader]=useState("vanilla");

  const active = users.find(p => p.id === selected) || users[0];
  const latest = gameVersions.find(v => v.type === "release");

  async function refresh() {
    try {
      const [v, p, admin] = await Promise.all([versions(), profiles(), versionAdminState()]);
      setVersionAdmin(admin);
      setGameVersions([...v, ...admin.customVersions.map(x => ({ id: x.id, type: x.versionType, url: x.metadataUrl, releaseTime: x.createdAt, custom: true, metadataUrl: x.metadataUrl, javaMajor: x.javaMajor ?? undefined, loader: x.loader }))]);
      setUsers(p);
      if (!selected && p[0]) setSelected(p[0].id);
    } catch (e) {
      setMessage(String(e));
    }
  }

  useEffect(() => {
    void refresh();
    void javaVersion().then(setJava).catch(() => setJava("Not detected"));
  }, []);

  async function refreshAdmin(){try{const s=await versionAdminState();setVersionAdmin(s);setGameVersions(current=>[...current.filter(v=>!v.custom),...s.customVersions.map(c=>({id:c.id,type:c.versionType,url:c.metadataUrl,releaseTime:c.createdAt,custom:true,metadataUrl:c.metadataUrl,javaMajor:c.javaMajor??undefined,loader:c.loader}))]);}catch(e){setMessage(String(e));}}
  async function createOwner(){try{await setupVersionOwner(ownerPin);setOwnerPin("");await refreshAdmin();setMessage("Owner security configured");}catch(e){setMessage(String(e));}}
  async function addManager(){try{await grantVersionManager(ownerPin,newManagerPin);setNewManagerPin("");await refreshAdmin();setMessage("Manager permission granted");}catch(e){setMessage(String(e));}}
  async function revokeManager(){try{await revokeVersionManager(ownerPin,revokeManagerPin);setRevokeManagerPin("");await refreshAdmin();setMessage("Manager permission revoked");}catch(e){setMessage(String(e));}}
  async function addCustom(){try{await saveCustomVersion({pin:adminPin,id:customId.trim(),versionType:customType,metadataUrl:customUrl.trim(),javaMajor:customJava?Number(customJava):null,loader:customLoader});setCustomId("");setCustomUrl("");await refreshAdmin();setMessage("Custom version added");}catch(e){setMessage(String(e));}}
  async function removeCustom(id:string){try{await deleteCustomVersion(adminPin,id);await refreshAdmin();setMessage("Custom version removed");}catch(e){setMessage(String(e));}}

  async function create() {
    try {
      const p = await addProfile(username.trim());
      setUsers(current => [...current, p]);
      setSelected(p.id);
      setUsername("");
      setModal(false);
      setMessage("Local profile created");
    } catch (e) {
      setMessage(String(e));
    }
  }

  async function remove(id: string) {
    try {
      await deleteProfile(id);
      const next = users.filter(x => x.id !== id);
      setUsers(next);
      if (selected === id) setSelected(next[0]?.id || "");
      setMessage("Profile removed");
    } catch (e) {
      setMessage(String(e));
    }
  }

  async function search() {
    if (!query.trim()) return;
    setLoading(true);
    try {
      setProjects(await searchModrinth(query, kind));
    } catch (e) {
      setMessage(String(e));
    } finally {
      setLoading(false);
    }
  }

  async function installVersion(version: string) {\n    if (!desktop) { setMessage("Install Minecraft from the Windows desktop app."); return; }\n    setInstallingVersion(version);\n    setInstallResult("");\n    setMessage("Downloading official Minecraft files for " + version + "…");\n    try {\n      const result = await installVanillaVersion(version);\n      setInstallResult("Minecraft " + result.version + " files downloaded. " + result.librariesDownloaded + " libraries and " + result.assetsDownloaded + " assets verified. Launch support is the next engine stage.");\n      setMessage("Minecraft files installed: " + version);\n    } catch (e) { setMessage(String(e)); }\n    finally { setInstallingVersion(""); }\n  }\n\n  async function inspectRuntime(version: string) {
    setRuntimeLoading(true);
    setRuntimeInfo(null);
    const parts = version.split(/[+-]/)[0].split(".").map(Number);
    const legacyLoader = parts[0] === 1 && (parts[1] ?? 0) < 14;
    const requestedLoader = legacyLoader ? "forge" : (gameVersions.find(v=>v.id===version)?.loader || loader);
    try {
      const profile = await runtimeProfile(version, requestedLoader);
      const customVersion = gameVersions.find(v => v.id === version && v.custom);
      if (customVersion?.javaMajor) profile.javaMajor = customVersion.javaMajor;
      setRuntimeInfo(profile);
      setMessage("Runtime compatibility profile resolved");
    } catch (e) {
      setMessage(String(e));
    } finally {
      setRuntimeLoading(false);
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><span>A</span><i /></div>
          <div className="brand-copy"><b>ALI<span>CLIENT</span></b><small>MINECRAFT, REIMAGINED</small></div>
        </div>

        <div className="workspace-label">WORKSPACE</div>
        <nav className="main-nav">
          {nav.map(item => (
            <button key={item.id} className={page === item.id ? "nav-item active" : "nav-item"} onClick={() => setPage(item.id)}>
              <item.icon size={17} strokeWidth={1.8} />
              <span>{item.label}</span>
              {page === item.id && <i className="active-indicator" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-spacer" />
        <div className="sidebar-promo">
          <div className="promo-orb"><Sparkles size={17} /></div>
          <b>Your game. Your way.</b>
          <p>Build the Minecraft experience you want.</p>
          <button onClick={() => setPage("mods")}>Explore mods <ArrowUpRight size={14} /></button>
        </div>
        <div className="sidebar-runtime">
          <span className="runtime-light" />
          <div><b>{desktop ? "Desktop environment" : "Preview environment"}</b><small>{desktop ? "Native runtime connected" : "Tauri runtime not connected"}</small></div>
        </div>
        <div className="sidebar-user">
          <div className="user-avatar">{active?.username?.[0]?.toUpperCase() || "A"}</div>
          <div className="user-info"><b>{active?.username || "Guest profile"}</b><small>{active ? "Local profile" : "No account selected"}</small></div>
          <button aria-label="Manage accounts" onClick={() => setPage("profiles")}><ChevronDown size={15} /></button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Ali Client</span><ChevronRight size={13} /><b>{nav.find(n => n.id === page)?.label}</b></div>
          <div className="topbar-actions">
            <div className="build-pill"><span /> PREVIEW BUILD</div>
            <button className="help-button" aria-label="Help"><CircleHelp size={17} /></button>
            <div className="top-avatar">A</div>
          </div>
        </header>

        <div className="page-content">
          {page === "home" && <>
            <section className="welcome-hero">
              <div className="hero-grid" />
              <div className="hero-content">
                <div className="eyebrow"><span className="eyebrow-icon"><WandSparkles size={13} /></span> THE NEXT WAY TO PLAY</div>
                <h1>Minecraft,<br /><em>your universe.</em></h1>
                <p>One place for your versions, mods and setup. Make every session feel like yours.</p>
                <div className="hero-buttons">
                  <button className="button-primary" onClick={() => setPage("versions")}><Gamepad2 size={16} /> Explore versions <ArrowUpRight size={14} /></button>
                  <button className="button-quiet" onClick={() => setPage("mods")}>Discover mods <ChevronRight size={15} /></button>
                </div>
              </div>
              <div className="hero-art" aria-hidden="true">
                <div className="planet-halo halo-one" /><div className="planet-halo halo-two" />
                <div className="planet"><div className="planet-face" /><div className="planet-shine" /></div>
                <div className="float-cube cube-one" /><div className="float-cube cube-two" />
                <div className="art-label"><span /> JAVA EDITION <b>·</b> READY TO CONFIGURE</div>
              </div>
              <div className="hero-index">01 <span>/</span> 04</div>
            </section>

            <div className="section-heading">
              <div><div className="section-kicker">YOUR ENVIRONMENT</div><h2>Overview</h2></div>
              <button className="text-action" onClick={() => setPage("settings")}>Manage preferences <ArrowUpRight size={14} /></button>
            </div>

            <div className="metrics-grid">
              <Metric icon={Layers3} label="GAME VERSIONS" value={String(gameVersions.length || "—")} detail="Mojang version manifest" />
              <Metric icon={UserRound} label="PLAYER PROFILES" value={String(users.length)} detail="Saved on this device" />
              <Metric icon={Cpu} label="JAVA RUNTIME" value={java.startsWith("Java") ? "Detected" : "Check needed"} detail={java} />
              <Metric icon={HardDrive} label="MEMORY ALLOCATION" value={ram + " GB"} detail="Preferred game memory" />
            </div>

            <div className="home-bottom">
              <section className="surface quick-panel">
                <div className="surface-heading"><div><div className="section-kicker">SHORTCUTS</div><h3>Quick access</h3></div><Command size={17} /></div>
                <Quick icon={Layers3} title="Game versions" detail="Browse releases and snapshots" onClick={() => setPage("versions")} />
                <Quick icon={Blocks} title="Mod library" detail="Find mods, shaders and packs" onClick={() => setPage("mods")} />
                <Quick icon={UserRound} title="Player accounts" detail="Manage your local identities" onClick={() => setPage("profiles")} />
              </section>
              <section className="surface release-panel">
                <div className="release-top"><div className="section-kicker">LATEST RELEASE</div><span className="release-icon"><Download size={16} /></span></div>
                <div className="release-version">{latest?.id || "—"}</div>
                <div className="release-caption">Minecraft Java Edition</div>
                <div className="release-line" />
                <p>{latest ? "Latest release listed in Mojang's public manifest." : "Loading the official game version manifest."}</p>
                <button className="button-outline" onClick={() => setPage("versions")}>View all versions <ArrowUpRight size={14} /></button>
              </section>
            </div>
            <div className="info-strip"><ShieldCheck size={16} /><span>Offline profiles are local identities. They do not bypass Minecraft ownership checks or Microsoft authentication.</span><span className="info-status">ACCOUNT NOTICE</span></div>
          </>}

          {page === "versions" && <>
            <PageHeading eyebrow="GAME LIBRARY" title="Game versions" description="Choose the Minecraft Java version you want to explore." />
            <div className="toolbar"><div className="filter-tabs">{["release","snapshot","old_beta","old_alpha","all"].map(x=><button key={x} className={filter===x?"selected":""} onClick={()=>setFilter(x)}>{x==="all"?"All versions":x==="old_beta"?"Beta":x==="old_alpha"?"Alpha":x[0].toUpperCase()+x.slice(1)+"s"}</button>)}</div><div className="version-tools"><select value={loader} onChange={e => setLoader(e.target.value)} aria-label="Preferred mod loader"><option value="fabric">Fabric</option><option value="forge">Forge</option><option value="neoforge">NeoForge</option><option value="quilt">Quilt</option><option value="vanilla">Vanilla</option></select><input className="version-search" value={versionQuery} onChange={e=>setVersionQuery(e.target.value)} placeholder="Search versions…" aria-label="Search versions"/><button className="row-action" onClick={() => void refresh()}><Activity size={13}/> Refresh</button><span className="result-count">{gameVersions.length} versions found</span></div></div>
            <div className="version-list">{gameVersions.filter(v => (filter === "all" || v.type === filter) && v.id.toLowerCase().includes(versionQuery.toLowerCase())).map(v => <div className="version-row" key={v.id}><div className="version-symbol"><Layers3 size={18} /></div><div className="version-main"><b>Minecraft {v.id}</b><small>{v.type} release <span>·</span> {new Date(v.releaseTime).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}</small></div><span className={"version-tag " + v.type}>{v.custom ? "custom" : v.type}</span><button className="row-action" disabled={runtimeLoading} onClick={() => void inspectRuntime(v.id)}>{runtimeLoading ? <LoaderCircle className="spin" size={13} /> : "Check compatibility"} <ArrowUpRight size={13} /></button><button className="row-action" disabled={!desktop || !!installingVersion || v.custom} onClick={() => void installVersion(v.id)}>{installingVersion === v.id ? <LoaderCircle className="spin" size={13} /> : <Download size={13} />} {installingVersion === v.id ? "Installing…" : "Install"}</button></div>)}</div>
            {installResult && <div className="info-strip"><Download size={16}/><span>{installResult}</span></div>}\n            {runtimeInfo && <section className="surface runtime-panel"><div><div className="section-kicker">COMPATIBILITY RESOLVED</div><h3>Minecraft {runtimeInfo.gameVersion}</h3><p>{runtimeInfo.generation.replaceAll("-", " ")} · {runtimeInfo.clientModProfile}</p></div><div className="runtime-facts"><span>JAVA <b>{runtimeInfo.javaMajor}</b></span><span>DEFAULT <b>{runtimeInfo.defaultLoader}</b></span><span>AVAILABLE <b>{runtimeInfo.supportedLoaders.join(", ")}</b></span></div><div className="runtime-note">Compatibility checks are informational. The current installer prepares official Vanilla game files; loader setup and game launching are separate pending stages.</div></section>}
          </>}

          {page === "mods" && <>
            <PageHeading eyebrow="COMMUNITY CONTENT" title="Mod library" description="Discover community projects from Modrinth and shape your setup." />
            <div className="search-panel"><div className="search-input-wrap"><Search size={17} /><input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === "Enter" && void search()} placeholder="Search mods, shaders, resource packs..." aria-label="Search community content" /></div><select value={kind} onChange={e => setKind(e.target.value as ProjectKind)} aria-label="Content type"><option value="mod">Mods</option><option value="shader">Shaders</option><option value="resourcepack">Resource packs</option><option value="modpack">Modpacks</option></select><button className="button-primary search-submit" disabled={loading || !query.trim()} onClick={() => void search()}>{loading ? <LoaderCircle className="spin" size={16} /> : <Search size={16} />} Search</button></div>
            {projects.length ? <div className="project-grid">{projects.map(p => <article className="project-card" key={p.project_id}><div className="project-card-top">{p.icon_url ? <img src={p.icon_url} alt="" /> : <div className="project-placeholder"><Blocks size={18} /></div>}<span>{p.project_type}</span></div><h3>{p.title}</h3><p>{p.description}</p><div className="project-meta">{Intl.NumberFormat("en", { notation: "compact" }).format(p.downloads)} downloads <span>·</span> {p.author}</div><a href={"https://modrinth.com/" + p.project_type + "/" + p.slug} target="_blank" rel="noreferrer">View on Modrinth <ArrowUpRight size={13} /></a></article>)}</div> : <div className="empty-state"><div className="empty-icon"><Search size={22} /></div><b>Find something worth installing.</b><span>Search the Modrinth community to explore mods, shaders and more.</span></div>}
          </>}

          {page === "profiles" && <>
            <PageHeading eyebrow="PLAYER IDENTITIES" title="Accounts" description="Manage the player profiles available in this local setup." />
            <section className="surface account-surface"><div className="surface-heading account-heading"><div><h3>Your profiles</h3><p>Local offline identities · Not Microsoft-authenticated</p></div><button className="button-primary" onClick={() => setModal(true)}><Plus size={16} /> Add profile</button></div>
              {users.length ? users.map(p => <div className="account-row" key={p.id}><div className="user-avatar large">{p.username[0].toUpperCase()}</div><div className="version-main"><b>{p.username}</b><small>Offline profile <span>·</span> {p.uuid.slice(0, 8)}...</small></div>{selected === p.id && <span className="current-badge"><Check size={12} /> Selected</span>}<button className="delete-button" onClick={() => void remove(p.id)} aria-label={"Remove " + p.username}><Trash2 size={16} /></button></div>) : <div className="empty-state compact"><div className="empty-icon"><UserRound size={22} /></div><b>No profiles yet</b><span>Create a local profile to personalize your launcher.</span></div>}
            </section>
            <div className="info-strip"><ShieldCheck size={16} /><span>Offline profiles cannot access services or servers that require Microsoft authentication.</span><span className="info-status">ACCOUNT NOTICE</span></div>
          </>}

          {page === "settings" && <>
            <PageHeading eyebrow="PREFERENCES" title="Settings" description="Configure how Ali Client should prepare your game." />
            <div className="settings-grid">
              <section className="surface setting-card"><div className="setting-icon"><HardDrive size={19} /></div><div className="setting-label">PERFORMANCE</div><h3>Memory allocation</h3><p>Preferred maximum RAM for a future game launch.</p><div className="setting-value">{ram}<span>GB</span></div><input type="range" min="2" max="16" value={ram} onChange={e => setRam(Number(e.target.value))} aria-label="Memory allocation" /><div className="range-labels"><span>2 GB</span><span>16 GB</span></div></section>
              <section className="surface setting-card"><div className="setting-icon"><Monitor size={19} /></div><div className="setting-label">SYSTEM</div><h3>Java runtime</h3><p>Java executable detection on this device.</p><div className="setting-value small-value">{java}</div><button className="button-outline" onClick={() => void javaVersion().then(setJava).catch(() => setJava("Not detected"))}>Check again <Activity size={14} /></button></section>
              <section className="surface setting-card"><div className="setting-icon"><ShieldCheck size={19} /></div><div className="setting-label">PRIVACY</div><h3>Account security</h3><p>Ali Client does not ask for or store your passwords.</p><div className="security-value"><span /> Secure by design</div></section>
              <section className="surface setting-card"><div className="setting-icon"><Zap size={19} /></div><div className="setting-label">APPLICATION</div><h3>Ali Client</h3><p>Current application build information.</p><div className="setting-value small-value">Version 0.1.0 <span className="preview-tag">PREVIEW</span></div></section>
            </div>
            <section className="surface version-admin-panel"><div className="surface-heading"><div><div className="section-kicker">VERSION CONTROL</div><h3>Version administration</h3><p>Owner and Manager permissions for custom versions.</p></div><Shield size={19}/></div>
            {!versionAdmin.ownerConfigured ? <div className="admin-form"><b>First-time Owner setup</b><p>Create an Owner PIN with at least 8 characters. Only its hash is saved on this device.</p><label>Owner PIN<input type="password" value={ownerPin} onChange={e=>setOwnerPin(e.target.value)} placeholder="At least 8 characters"/></label><button className="button-primary" disabled={ownerPin.length<8||!desktop} onClick={()=>void createOwner()}>Set Owner PIN</button></div> :
            <div className="admin-form"><div className="admin-status"><span>Owner configured</span><b>{versionAdmin.managerCount} Manager PIN(s)</b></div>
            <label>Owner PIN<input type="password" value={ownerPin} onChange={e=>setOwnerPin(e.target.value)} placeholder="Required to grant Managers"/></label><label>New Manager PIN<input type="password" value={newManagerPin} onChange={e=>setNewManagerPin(e.target.value)} placeholder="Separate PIN for a Manager"/></label><button className="button-outline" disabled={ownerPin.length<8||newManagerPin.length<8} onClick={()=>void addManager()}>Grant Manager permission</button><label>Manager PIN to revoke<input type="password" value={revokeManagerPin} onChange={e=>setRevokeManagerPin(e.target.value)} placeholder="Enter the Manager PIN to revoke"/></label><button className="button-outline" disabled={ownerPin.length<8||revokeManagerPin.length<8} onClick={()=>void revokeManager()}>Revoke Manager permission</button>
            <div className="admin-divider"/><label>Manager / Owner PIN<input type="password" value={adminPin} onChange={e=>setAdminPin(e.target.value)} placeholder="Enter authorized PIN to manage versions"/></label>
            <div className="admin-fields"><label>Version ID<input value={customId} onChange={e=>setCustomId(e.target.value)} placeholder="e.g. 26.4"/></label><label>Category<select value={customType} onChange={e=>setCustomType(e.target.value)}><option value="custom">Custom</option><option value="release">Release</option><option value="snapshot">Snapshot</option><option value="old_beta">Beta</option><option value="old_alpha">Alpha</option></select></label><label className="wide">Metadata URL<input value={customUrl} onChange={e=>setCustomUrl(e.target.value)} placeholder="https://… (HTTPS required)"/></label><label>Java major<input type="number" min="8" max="99" value={customJava} onChange={e=>setCustomJava(e.target.value)}/></label><label>Loader<select value={customLoader} onChange={e=>setCustomLoader(e.target.value)}><option value="vanilla">Vanilla</option><option value="forge">Forge</option><option value="fabric">Fabric</option><option value="quilt">Quilt</option><option value="neoforge">NeoForge</option></select></label></div>
            <button className="button-primary" disabled={adminPin.length<8||!customId.trim()||!customUrl.trim()} onClick={()=>void addCustom()}><Plus size={15}/> Add custom version</button>
            <p className="admin-help">Managers can add and remove custom entries. Only Owner can grant Manager access. Official Mojang versions are read-only.</p>
            {versionAdmin.customVersions.map(v=><div className="custom-version-row" key={v.id}><span><b>{v.id}</b><small>{v.versionType} · Java {v.javaMajor??"metadata"} · {v.loader}</small></span><button className="delete-button" onClick={()=>void removeCustom(v.id)} aria-label={"Delete "+v.id}><Trash2 size={15}/></button></div>)}</div>}
            {!desktop&&<p className="admin-help">Open the installed desktop application to configure local permissions.</p>}</section>
          </>}
        </div>
        <footer className="statusbar"><div><span className="status-dot" />{message}</div><span>ALI CLIENT <b>0.1.0</b></span></footer>
      </main>

      {modal && <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setModal(false)}><div className="profile-modal"><button className="modal-close" onClick={() => setModal(false)}>×</button><div className="modal-icon"><UserRound size={20} /></div><div className="section-kicker">NEW PLAYER IDENTITY</div><h2>Create a profile</h2><p>Choose a username between 3 and 16 characters. Letters, numbers and underscores are supported.</p><label htmlFor="profile-name">Username</label><input id="profile-name" autoFocus maxLength={16} value={username} onChange={e => setUsername(e.target.value)} onKeyDown={e => e.key === "Enter" && /^[A-Za-z0-9_]{3,16}$/.test(username) && void create()} placeholder="YourPlayerName" /><div className="modal-actions"><button className="button-quiet" onClick={() => setModal(false)}>Cancel</button><button className="button-primary" disabled={!/^[A-Za-z0-9_]{3,16}$/.test(username)} onClick={() => void create()}><Plus size={15} /> Create profile</button></div></div></div>}
    </div>
  );
}

function Metric({ icon: Icon, label, value, detail }: { icon: typeof Home; label: string; value: string; detail: string }) {
  return <div className="metric-card"><div className="metric-top"><span>{label}</span><Icon size={17} /></div><strong>{value}</strong><small>{detail}</small><div className="metric-accent" /></div>;
}
function Quick({ icon: Icon, title, detail, onClick }: { icon: typeof Home; title: string; detail: string; onClick: () => void }) {
  return <button className="quick-link" onClick={onClick}><span className="quick-icon"><Icon size={17} /></span><span className="quick-copy"><b>{title}</b><small>{detail}</small></span><ArrowUpRight size={15} /></button>;
}
function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="page-heading"><div className="section-kicker">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>;
}
