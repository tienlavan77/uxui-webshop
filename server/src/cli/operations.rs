//! Installation operations: root confinement, GitHub downloads, activation, health and user service.
use super::*;
use fs2::FileExt;
use std::time::Duration;

/// Return the artifact ABI label used consistently by the manifest and GitHub assets.
pub fn target_name() -> String {
    env!("SHOPUI_BUILD_TARGET").to_owned()
}
/// Resolve the actual user's home without overwriting environment state.
pub fn user_home() -> Result<PathBuf, Box<dyn Error>> {
    Ok(PathBuf::from(env::var("HOME")?))
}
/// Serialize all activation operations against one installation.
pub fn operation_lock(root: &Path) -> Result<fs::File, Box<dyn Error>> {
    let file = fs::OpenOptions::new()
        .create(true)
        .truncate(false)
        .write(true)
        .open(root.join(".operation.lock"))?;
    file.try_lock_exclusive()
        .map_err(|_| "another shopui operation is active")?;
    Ok(file)
}
/// Copy a verified artifact to staging and atomically rename it to its immutable version.
pub fn stage_release(root: &Path, source: &Path) -> Result<PathBuf, Box<dyn Error>> {
    if root.canonicalize()?.starts_with(source.canonicalize()?) {
        return Err("installation root must not be inside source artifact".into());
    }
    let manifest: Manifest = serde_json::from_slice(&fs::read(source.join("manifest.json"))?)?;
    verify_manifest(source, &manifest)?;
    let directory = root.join("releases");
    fs::create_dir_all(&directory)?;
    let destination = directory.join(&manifest.version);
    if destination.exists() {
        return Err("release already installed; use rollback for an existing version".into());
    }
    let stage = directory.join(format!(".stage-{}", uuid::Uuid::new_v4()));
    copy_tree(source, &stage)?;
    verify_manifest(&stage, &manifest)?;
    fs::rename(stage, &destination)?;
    Ok(destination)
}
/// Write root metadata without changing config, secrets, or generated pages.
pub fn write_metadata(root: &Path) -> Result<(), Box<dyn Error>> {
    let data = std::collections::BTreeMap::from([("root", root.to_string_lossy().to_string())]);
    let temporary = root.join("install.toml.next");
    fs::write(&temporary, toml::to_string(&data)?)?;
    fs::rename(temporary, root.join("install.toml"))?;
    Ok(())
}
/// Register the stable CLI link without overwriting another installation's command.
pub fn bind_cli(root: &Path) -> Result<(), Box<dyn Error>> {
    let bin = user_home()?.join(".local/bin");
    fs::create_dir_all(&bin)?;
    let link = bin.join("shopui");
    if fs::symlink_metadata(&link).is_ok()
        && fs::read_link(&link).ok() != Some(root.join("bin/shopui"))
    {
        return Err("~/.local/bin/shopui already belongs to another installation".into());
    }
    replace_link(&link, &root.join("bin/shopui"))?;
    let config_dir = user_home()?.join(".config/shopui");
    fs::create_dir_all(&config_dir)?;
    let metadata = std::collections::BTreeMap::from([("root", root.to_string_lossy().to_string())]);
    fs::write(config_dir.join("install.toml"), toml::to_string(&metadata)?)?;
    println!(
        "bound {} (add ~/.local/bin to PATH if needed)",
        link.display()
    );
    Ok(())
}
/// Derive a unique service name for multiple installations under one user.
fn service_name(root: &Path) -> String {
    format!(
        "shopui-{}.service",
        &digest_bytes(root.to_string_lossy().as_bytes())[..12]
    )
}
/// Quote a systemd path and escape specifiers without shell evaluation.
fn unit_path(path: &Path) -> String {
    format!(
        "\"{}\"",
        path.to_string_lossy()
            .replace('\\', "\\\\")
            .replace('"', "\\\"")
            .replace('%', "%%")
    )
}
/// Generate a user unit; operator explicitly enables/starts it after editing production config.
pub fn write_service(root: &Path) -> Result<(), Box<dyn Error>> {
    if root.to_string_lossy().contains(['\n', '\r']) {
        return Err("invalid installation path".into());
    }
    let units = user_home()?.join(".config/systemd/user");
    fs::create_dir_all(&units)?;
    let name = service_name(root);
    let unit = format!(
        "[Unit]\nDescription=Webshop UI\nAfter=network.target\n\n[Service]\nWorkingDirectory={}\nEnvironmentFile={}\nExecStart={}\nRestart=on-failure\nRestartSec=3\nNoNewPrivileges=true\nUMask=0077\n\n[Install]\nWantedBy=default.target\n",
        unit_path(root),
        unit_path(&root.join("config/ui.env")),
        unit_path(&root.join("current/webshop-ui-server"))
    );
    fs::write(units.join(&name), unit)?;
    run(root, "systemctl", &["--user", "daemon-reload"])?;
    println!("service ready: systemctl --user enable --now {name}");
    Ok(())
}
/// Restart only this installation's derived systemd user unit.
pub fn restart(root: &Path) -> Result<(), Box<dyn Error>> {
    run(
        root,
        "systemctl",
        &["--user", "restart", &service_name(root)],
    )
}
/// Read only the bind address to perform local health checks; never print environment secrets.
pub fn runtime_health(root: &Path) -> Result<(), Box<dyn Error>> {
    let config = fs::read_to_string(root.join("config/ui.env"))?;
    let address = config
        .lines()
        .find_map(|s| s.strip_prefix("UI_SERVER_ADDR="))
        .unwrap_or("127.0.0.1:3030");
    let address: std::net::SocketAddr = address.parse()?;
    let address = std::net::SocketAddr::new(
        if address.ip().is_unspecified() {
            std::net::IpAddr::V4(std::net::Ipv4Addr::LOCALHOST)
        } else {
            address.ip()
        },
        address.port(),
    );
    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(2))
        .build()?;
    let manifest: Manifest =
        serde_json::from_slice(&fs::read(root.join("current/manifest.json"))?)?;
    for _ in 0..15 {
        let matching = client
            .get(format!("http://{address}/health"))
            .send()
            .and_then(|r| r.error_for_status())
            .and_then(|r| r.json::<serde_json::Value>())
            .is_ok_and(|data| {
                data["version"].as_str().is_some_and(|v| {
                    v.trim_start_matches('v') == manifest.version.trim_start_matches('v')
                })
            });
        if matching
            && client
                .get(format!("http://{address}/ready"))
                .send()
                .is_ok_and(|r| r.status().is_success())
        {
            return Ok(());
        }
        std::thread::sleep(Duration::from_millis(500));
    }
    Err("UI server health check failed".into())
}
/// Activate a verified candidate and restore both server/CLI links when restart or health fails.
fn activate(root: &Path, destination: &Path) -> Result<(), Box<dyn Error>> {
    let old = fs::canonicalize(root.join("current"))?;
    if !destination
        .canonicalize()?
        .starts_with(root.join("releases").canonicalize()?)
    {
        return Err("release outside installation".into());
    }
    let manifest: Manifest = serde_json::from_slice(&fs::read(destination.join("manifest.json"))?)?;
    verify_manifest(destination, &manifest)?;
    audit(root, "activation-start", &manifest.version)?;
    replace_link(&root.join("current"), destination)?;
    if let Err(error) = restart(root).and_then(|_| runtime_health(root)) {
        replace_link(&root.join("current"), &old)?;
        let recovery = restart(root).and_then(|_| runtime_health(root));
        audit(root, "activation-rolled-back", &manifest.version)?;
        return Err(format!(
            "activation failed: {error}; restored previous release, recovery healthy: {}",
            recovery.is_ok()
        )
        .into());
    }
    replace_link(&root.join("previous"), &old)?;
    write_metadata(root)?;
    audit(root, "activation-complete", &manifest.version)?;
    println!("activated {}", manifest.version);
    Ok(())
}
/// Stage an update while preserving config and data, then activate through the health gate.
pub fn activate_update(root: &Path, source: &Path) -> Result<(), Box<dyn Error>> {
    let incoming: Manifest = serde_json::from_slice(&fs::read(source.join("manifest.json"))?)?;
    verify_manifest(source, &incoming)?;
    let current: Manifest = serde_json::from_slice(&fs::read(root.join("current/manifest.json"))?)?;
    if current.version == incoming.version {
        if digest_file(&source.join("manifest.json"))?
            != digest_file(&root.join("current/manifest.json"))?
        {
            return Err("same version has different content".into());
        }
        println!("already running {}", current.version);
        return Ok(());
    }
    let target = stage_release(root, source)?;
    activate(root, &target)
}
/// Roll back to a verified installed version or previous link using the same health gate.
pub fn rollback(root: &Path, version: Option<String>) -> Result<(), Box<dyn Error>> {
    let target = match version {
        Some(version) => {
            if !valid_version(&version) {
                return Err("invalid version".into());
            }
            root.join("releases").join(version)
        }
        None => fs::canonicalize(root.join("previous"))?,
    };
    activate(root, &target)
}

pub struct Artifact {
    pub path: PathBuf,
    temporary: bool,
}
impl Drop for Artifact {
    /// Remove only a disposable download directory created by this process.
    fn drop(&mut self) {
        if self.temporary {
            let _ = fs::remove_dir_all(&self.path);
        }
    }
}
/// Resolve a verified local directory or fetch the fixed repository's release over HTTPS.
pub fn source_release(
    local: Option<PathBuf>,
    version: Option<String>,
) -> Result<Artifact, Box<dyn Error>> {
    if let Some(path) = local {
        if version.is_some() {
            return Err("choose --release or --version".into());
        }
        return Ok(Artifact {
            path: path.canonicalize()?,
            temporary: false,
        });
    }
    let selector = match version {
        Some(v) => {
            if !valid_version(&v) {
                return Err("invalid version".into());
            }
            format!("tags/{v}")
        }
        None => "latest".into(),
    };
    let client = reqwest::blocking::Client::builder()
        .user_agent("shopui")
        .timeout(Duration::from_secs(180))
        .redirect(reqwest::redirect::Policy::custom(|attempt| {
            let url = attempt.url();
            if attempt.previous().len() < 8
                && url.scheme() == "https"
                && matches!(
                    url.host_str(),
                    Some(
                        "github.com"
                            | "api.github.com"
                            | "release-assets.githubusercontent.com"
                            | "objects.githubusercontent.com"
                    )
                )
            {
                attempt.follow()
            } else {
                attempt.error("untrusted release redirect")
            }
        }))
        .build()?;
    let metadata: serde_json::Value = client
        .get(format!(
            "https://api.github.com/repos/tienlavan77/uxui-webshop/releases/{selector}"
        ))
        .send()?
        .error_for_status()?
        .json()?;
    let version = metadata["tag_name"].as_str().ok_or("release missing tag")?;
    if !valid_version(version) {
        return Err("invalid release tag".into());
    }
    let name = format!("shopui-{version}-{}.tar.gz", target_name());
    let base = format!("https://github.com/tienlavan77/uxui-webshop/releases/download/{version}");
    let mut archive = client
        .get(format!("{base}/{name}"))
        .send()?
        .error_for_status()?;
    let checksum = client
        .get(format!("{base}/{name}.sha256"))
        .send()?
        .error_for_status()?
        .text()?;
    let temporary = env::temp_dir().join(format!("shopui-{}", uuid::Uuid::new_v4()));
    fs::create_dir(&temporary)?;
    let artifact = Artifact {
        path: temporary,
        temporary: true,
    };
    let tarball = artifact.path.join("download.tar.gz");
    let mut file = fs::File::create(&tarball)?;
    io::copy(
        &mut Read::by_ref(&mut archive).take(1024 * 1024 * 1024 + 1),
        &mut file,
    )?;
    if file.metadata()?.len() > 1024 * 1024 * 1024 {
        return Err("release download too large".into());
    }
    if checksum.split_whitespace().next() != Some(digest_file(&tarball)?.as_str()) {
        return Err("archive checksum mismatch".into());
    }
    let decoder = flate2::read::GzDecoder::new(fs::File::open(&tarball)?);
    let mut archive = tar::Archive::new(decoder);
    let mut total = 0u64;
    let mut entries = std::collections::HashSet::new();
    for entry in archive.entries()? {
        let mut entry = entry?;
        let path = entry.path()?.into_owned();
        if path.components().any(|p| {
            !matches!(
                p,
                std::path::Component::Normal(_) | std::path::Component::CurDir
            )
        }) || !(entry.header().entry_type().is_file() || entry.header().entry_type().is_dir())
        {
            return Err("unsafe archive entry".into());
        }
        if path == Path::new("download.tar.gz") {
            return Err("reserved archive path".into());
        }
        if !entries.insert(path.clone()) {
            return Err("duplicate archive path".into());
        }
        total = total
            .checked_add(entry.size())
            .ok_or("archive size overflow")?;
        if total > 2 * 1024 * 1024 * 1024 {
            return Err("unpacked archive too large".into());
        }
        if !entry.unpack_in(&artifact.path)? {
            return Err("archive path escapes root".into());
        }
    }
    fs::remove_file(tarball)?;
    let manifest: Manifest =
        serde_json::from_slice(&fs::read(artifact.path.join("manifest.json"))?)?;
    if manifest.version != version {
        return Err("release tag and manifest mismatch".into());
    }
    verify_manifest(&artifact.path, &manifest)?;
    Ok(artifact)
}

/// Record operation outcomes without storing environment values, tokens or cookies.
pub fn audit(root: &Path, action: &str, version: &str) -> Result<(), Box<dyn Error>> {
    use std::io::Write;
    use std::os::unix::fs::OpenOptionsExt;
    fs::create_dir_all(root.join("logs"))?;
    let mut log = fs::OpenOptions::new()
        .create(true)
        .append(true)
        .mode(0o600)
        .open(root.join("logs/operations.jsonl"))?;
    let timestamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)?
        .as_secs();
    writeln!(
        log,
        "{}",
        serde_json::json!({"timestamp": timestamp, "action": action, "version": version})
    )?;
    Ok(())
}
