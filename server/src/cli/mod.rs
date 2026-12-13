//! `shopui` CLI: builds local releases and installs immutable UI server artifacts.
use clap::{Parser, Subcommand};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    env,
    error::Error,
    fs,
    io::{self, Read},
    path::{Path, PathBuf},
    process::Command,
};
use walkdir::WalkDir;

#[derive(Parser)]
#[command(
    name = "shopui",
    version = env!("SHOPUI_RELEASE_VERSION"),
    about = "Build and operate Webshop UI releases"
)]
pub struct Cli {
    #[command(subcommand)]
    command: CommandKind,
}
#[derive(Subcommand)]
enum CommandKind {
    /// Build Vite and Rust artifacts into releases/<version>.
    Release {
        #[arg(long)]
        version: String,
        #[arg(long)]
        package: bool,
        /// Build, push branch/tag and publish GitHub assets (requires gh authentication).
        #[arg(long)]
        publish: bool,
    },
    /// Install a verified local or GitHub release in the current directory or --dir.
    Install {
        #[arg(long, default_value = ".")]
        dir: PathBuf,
        #[arg(long)]
        release: Option<PathBuf>,
        #[arg(long)]
        version: Option<String>,
        #[arg(long)]
        no_bind: bool,
    },
    /// Download or activate a release, restart and rollback on health failure.
    Update {
        #[arg(long)]
        dir: Option<PathBuf>,
        #[arg(long)]
        release: Option<PathBuf>,
        #[arg(long)]
        version: Option<String>,
    },
    /// Restore the previous or an explicitly installed release.
    Rollback {
        #[arg(long)]
        dir: Option<PathBuf>,
        #[arg(long)]
        version: Option<String>,
    },
    /// Restart the installation systemd user service.
    Restart {
        #[arg(long)]
        dir: Option<PathBuf>,
    },
    /// Write a systemd user unit for this installation.
    Service {
        #[arg(long)]
        dir: Option<PathBuf>,
    },
    /// Register a short command in the user's local bin directory.
    Bind {
        #[arg(long)]
        dir: Option<PathBuf>,
    },
    /// Show installation and release metadata.
    Status {
        #[arg(long)]
        dir: Option<PathBuf>,
    },
    /// List installed releases.
    Releases {
        #[arg(long)]
        dir: Option<PathBuf>,
    },
    /// Verify the selected installation files.
    Health {
        #[arg(long)]
        dir: Option<PathBuf>,
    },
}
#[derive(Serialize, Deserialize)]
struct Manifest {
    version: String,
    target: String,
    files: Vec<ManifestFile>,
}
#[derive(Serialize, Deserialize)]
struct ManifestFile {
    path: String,
    bytes: u64,
    sha256: String,
}

/// Parse arguments and execute the selected release or installation operation.
pub fn main() -> Result<(), Box<dyn Error>> {
    execute(Cli::parse())
}
/// Dispatch a CLI command while preserving installation data outside releases.
fn execute(cli: Cli) -> Result<(), Box<dyn Error>> {
    match cli.command {
        CommandKind::Release {
            version,
            package,
            publish,
        } => release(&version, package, publish),
        CommandKind::Install {
            dir,
            release,
            version,
            no_bind,
        } => {
            fs::create_dir_all(&dir)?;
            let root = fs::canonicalize(dir)?;
            let _guard = operation_lock(&root)?;
            let artifact = source_release(release, version)?;
            install(&root, &artifact.path)?;
            if !no_bind {
                bind_cli(&root)?;
            }
            Ok(())
        }
        CommandKind::Update {
            dir,
            release,
            version,
        } => {
            let root = root(dir)?;
            let _guard = operation_lock(&root)?;
            let artifact = source_release(release, version)?;
            activate_update(&root, &artifact.path)
        }
        CommandKind::Rollback { dir, version } => {
            let root = root(dir)?;
            let _guard = operation_lock(&root)?;
            rollback(&root, version)
        }
        CommandKind::Restart { dir } => {
            let root = root(dir)?;
            restart(&root)?;
            runtime_health(&root)
        }
        CommandKind::Service { dir } => write_service(&root(dir)?),
        CommandKind::Bind { dir } => bind_cli(&root(dir)?),
        CommandKind::Status { dir } => status(&root(dir)?),
        CommandKind::Releases { dir } => {
            let root = if dir.is_none() && env::current_dir()?.join("package.json").is_file() {
                env::current_dir()?
            } else {
                root(dir)?
            };
            list_releases(&root)
        }
        CommandKind::Health { dir } => health(&root(dir)?),
    }
}
/// Resolve an installation root from an explicit directory, the CLI location, or metadata.
fn root(explicit: Option<PathBuf>) -> Result<PathBuf, Box<dyn Error>> {
    if let Some(path) = explicit {
        return Ok(fs::canonicalize(path)?);
    }
    let executable = env::current_exe()?;
    for parent in executable.ancestors().skip(1) {
        if parent.join("install.toml").is_file() && parent.join("current").exists() {
            return Ok(parent.to_path_buf());
        }
    }
    if let Ok(path) = env::var("SHOPUI_ROOT") {
        return Ok(fs::canonicalize(path)?);
    }
    let metadata = user_home()?.join(".config/shopui/install.toml");
    if metadata.exists() {
        let data: toml::Value = toml::from_str(&fs::read_to_string(metadata)?)?;
        if let Some(path) = data.get("root").and_then(|v| v.as_str()) {
            return Ok(fs::canonicalize(path)?);
        }
    }
    Err("installation root not found; pass --dir".into())
}
/// Build UI and Rust artifacts into an immutable local release directory.
fn release(version: &str, package: bool, publish: bool) -> Result<(), Box<dyn Error>> {
    if !valid_version(version) {
        return Err("version must look like v0.1.0".into());
    }
    let root = env::current_dir()?;
    if !root.join("package-lock.json").is_file() || !root.join("server/Cargo.toml").is_file() {
        return Err("run release from the frontend source root".into());
    }
    let publication = if publish {
        Some(publish::preflight(&root, version)?)
    } else {
        None
    };
    fs::create_dir_all(root.join("releases"))?;
    let _guard = operation_lock(&root.join("releases"))?;
    let destination = root.join("releases").join(version);
    if destination.exists() {
        return Err(format!("release already exists: {}", destination.display()).into());
    }
    run(&root, "npm", &["ci"])?;
    run(&root, "npm", &["run", "build"])?;
    if publish {
        run(&root, "npm", &["test"])?;
        run(
            &root,
            "cargo",
            &["fmt", "--manifest-path", "server/Cargo.toml", "--check"],
        )?;
        run(
            &root,
            "cargo",
            &["test", "--locked", "--manifest-path", "server/Cargo.toml"],
        )?;
    }
    run_release_build(
        &root,
        version,
        "cargo",
        &[
            "build",
            "--locked",
            "--release",
            "--manifest-path",
            "server/Cargo.toml",
        ],
    )?;
    let stage = root
        .join("releases")
        .join(format!(".build-{}", uuid::Uuid::new_v4()));
    let destination_final = destination;
    let destination = stage;
    fs::create_dir_all(destination.join("ui/dist"))?;
    copy_tree(&root.join("ui/dist"), &destination.join("ui/dist"))?;
    let output = Command::new("cargo")
        .args([
            "metadata",
            "--no-deps",
            "--format-version",
            "1",
            "--manifest-path",
            "server/Cargo.toml",
        ])
        .current_dir(&root)
        .output()?;
    if !output.status.success() {
        return Err("cargo metadata failed".into());
    }
    let metadata: serde_json::Value = serde_json::from_slice(&output.stdout)?;
    let cargo_target = PathBuf::from(
        metadata["target_directory"]
            .as_str()
            .ok_or("missing Cargo target_directory")?,
    );
    copy_file(
        &cargo_target.join("release/webshop-ui-server"),
        &destination.join("webshop-ui-server"),
    )?;
    copy_file(
        &cargo_target.join("release/shopui"),
        &destination.join("shopui"),
    )?;
    let manifest = create_manifest(version, &destination)?;
    let json = serde_json::to_vec_pretty(&manifest)?;
    fs::write(destination.join("manifest.json"), &json)?;
    fs::write(
        destination.join("manifest.json.sha256"),
        format!("{}  manifest.json\n", digest_bytes(&json)),
    )?;
    fs::rename(&destination, &destination_final)?;
    let destination = destination_final;
    if package || publish {
        package_release(&root.join("releases"), version)?;
    }
    if let Some(publication) = publication {
        publish::publish(&root, version, &publication)?;
    }
    println!("created release {}", destination.display());
    Ok(())
}
/// Run a trusted build command from the source root and return a useful failure.
fn run(cwd: &Path, program: &str, args: &[&str]) -> Result<(), Box<dyn Error>> {
    let status = Command::new(program).args(args).current_dir(cwd).status()?;
    if !status.success() {
        return Err(format!("command failed: {program} {:?}", args).into());
    }
    Ok(())
}
/// Install an immutable local release with an atomic current symlink update.
fn install(root: &Path, release: &Path) -> Result<(), Box<dyn Error>> {
    if root.join("current").exists() {
        return Err("already installed; use shopui update".into());
    }
    let target = stage_release(root, release)?;
    for directory in ["bin", "config", "data/pages", "logs"] {
        fs::create_dir_all(root.join(directory))?;
    }
    let config = root.join("config/ui.env");
    if !config.exists() {
        use std::io::Write;
        use std::os::unix::fs::OpenOptionsExt;
        let mut file = fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .mode(0o600)
            .open(&config)?;
        write!(
            file,
            "UI_SERVER_ADDR=127.0.0.1:3030\nUI_DIST_DIR={}\nREDIS_URL=redis://127.0.0.1:6379/\nWEBSHOP_URL=http://127.0.0.1:3400\nUI_COOKIE_SECURE=true\nUI_ORIGINS=https://shop.example.com\n",
            root.join("current/ui/dist").display()
        )?;
    }
    replace_link(&root.join("current"), &target)?;
    replace_link(&root.join("bin/shopui"), &root.join("current/shopui"))?;
    write_metadata(root)?;
    let manifest: Manifest = serde_json::from_slice(&fs::read(target.join("manifest.json"))?)?;
    audit(root, "installed", &manifest.version)?;
    println!("installed {} at {}", manifest.version, root.display());
    Ok(())
}
/// Print current and previous links without exposing environment secrets.
fn status(root: &Path) -> Result<(), Box<dyn Error>> {
    println!("root: {}", root.display());
    println!("current: {}", link_target(&root.join("current"))?);
    println!("previous: {}", link_target(&root.join("previous"))?);
    if let Ok(bytes) = fs::read(root.join("current/manifest.json")) {
        let manifest: Manifest = serde_json::from_slice(&bytes)?;
        println!("version: {}\ntarget: {}", manifest.version, manifest.target);
    }
    println!("config: {}", root.join("config/ui.env").display());
    Ok(())
}
/// List installed immutable release directories in version order.
fn list_releases(root: &Path) -> Result<(), Box<dyn Error>> {
    let directory = root.join("releases");
    let mut entries = Vec::new();
    if directory.exists() {
        for entry in fs::read_dir(directory)? {
            let path = entry?.path();
            let name = path.file_name().unwrap().to_string_lossy().to_string();
            if path.is_dir() && valid_version(&name) {
                entries.push((name, path));
            }
        }
    }
    entries.sort_by_key(|(name, _)| {
        name[1..]
            .split('.')
            .map(|p| p.parse::<u64>().unwrap_or(0))
            .collect::<Vec<_>>()
    });
    let current = fs::canonicalize(root.join("current")).ok();
    for (name, path) in entries {
        println!(
            "{}{}",
            name,
            if current.as_ref() == Some(&path) {
                " (current)"
            } else {
                ""
            }
        );
    }
    Ok(())
}
/// Verify current binary, manifest and built UI entry point.
fn health(root: &Path) -> Result<(), Box<dyn Error>> {
    let current = fs::canonicalize(root.join("current"))?;
    let manifest: Manifest = serde_json::from_slice(&fs::read(current.join("manifest.json"))?)?;
    verify_manifest(&current, &manifest)?;
    runtime_health(root)?;
    println!("healthy: {}", current.display());
    Ok(())
}
/// Create a manifest for every artifact file except the manifest itself.
fn create_manifest(version: &str, directory: &Path) -> Result<Manifest, Box<dyn Error>> {
    let mut files = Vec::new();
    for entry in WalkDir::new(directory) {
        let entry = entry?;
        if entry.file_type().is_symlink() {
            return Err("release contains symbolic link".into());
        }
        let path = entry.path();
        if path.is_file()
            && path.file_name().unwrap() != "manifest.json"
            && path.file_name().unwrap() != "manifest.json.sha256"
        {
            let bytes = fs::metadata(path)?.len();
            files.push(ManifestFile {
                path: path
                    .strip_prefix(directory)?
                    .to_string_lossy()
                    .replace('\\', "/"),
                bytes,
                sha256: digest_file(path)?,
            });
        }
    }
    Ok(Manifest {
        version: version.into(),
        target: target_name(),
        files,
    })
}
/// Verify every manifest file before installation.
fn verify_manifest(directory: &Path, manifest: &Manifest) -> Result<(), Box<dyn Error>> {
    use std::path::Component;
    if !valid_version(&manifest.version) || manifest.target != target_name() {
        return Err("invalid version or incompatible target".into());
    }
    let bytes = fs::read(directory.join("manifest.json"))?;
    let checksum = fs::read_to_string(directory.join("manifest.json.sha256"))?;
    if checksum.split_whitespace().next() != Some(digest_bytes(&bytes).as_str()) {
        return Err("manifest checksum mismatch".into());
    }
    let mut names = std::collections::HashSet::new();
    for file in &manifest.files {
        if file.path.is_empty()
            || Path::new(&file.path)
                .components()
                .any(|c| !matches!(c, Component::Normal(_)))
            || !names.insert(file.path.as_str())
        {
            return Err("unsafe or duplicated manifest path".into());
        }
        let candidate = directory.join(&file.path);
        if !candidate
            .canonicalize()?
            .starts_with(directory.canonicalize()?)
        {
            return Err("artifact escapes release root".into());
        }
    }
    for required in ["shopui", "webshop-ui-server", "ui/dist/index.html"] {
        if !names.contains(required) {
            return Err(format!("missing required file: {required}").into());
        }
    }
    for entry in WalkDir::new(directory) {
        let entry = entry?;
        if entry.file_type().is_symlink() {
            return Err("symbolic links not allowed in release".into());
        }
        if entry.file_type().is_file() {
            let name = entry.path().strip_prefix(directory)?.to_string_lossy();
            if !["manifest.json", "manifest.json.sha256"].contains(&name.as_ref())
                && !names.contains(name.as_ref())
            {
                return Err("unlisted artifact file".into());
            }
        }
    }
    for file in &manifest.files {
        let path = directory.join(&file.path);
        if !path.is_file()
            || fs::metadata(&path)?.len() != file.bytes
            || digest_file(&path)? != file.sha256
        {
            return Err(format!("manifest verification failed: {}", file.path).into());
        }
    }
    Ok(())
}
/// Copy one file while creating its parent directory.
fn copy_file(source: &Path, destination: &Path) -> io::Result<()> {
    fs::create_dir_all(destination.parent().unwrap())?;
    fs::copy(source, destination)?;
    Ok(())
}
/// Copy a directory tree without following symbolic links.
fn copy_tree(source: &Path, destination: &Path) -> io::Result<()> {
    for entry in WalkDir::new(source).follow_links(false) {
        let entry = entry?;
        let relative = entry.path().strip_prefix(source).unwrap();
        let target = destination.join(relative);
        if entry.file_type().is_dir() {
            fs::create_dir_all(target)?;
        } else if entry.file_type().is_file() {
            copy_file(entry.path(), &target)?;
        }
    }
    Ok(())
}
/// Replace a symlink atomically through a temporary sibling path.
fn replace_link(link: &Path, target: &Path) -> io::Result<()> {
    let temporary = link.with_extension("next");
    let _ = fs::remove_file(&temporary);
    std::os::unix::fs::symlink(target, &temporary)?;
    fs::rename(temporary, link)?;
    Ok(())
}
/// Return a stable display target for an installation link.
fn link_target(path: &Path) -> io::Result<String> {
    Ok(fs::read_link(path)
        .map(|p| p.display().to_string())
        .unwrap_or_else(|_| "<not set>".into()))
}
/// Validate a release version against the expected tag format.
fn valid_version(value: &str) -> bool {
    let parts: Vec<_> = value.strip_prefix('v').unwrap_or("").split('.').collect();
    parts.len() == 3
        && parts
            .iter()
            .all(|part| !part.is_empty() && part.chars().all(|c| c.is_ascii_digit()))
}
/// Hash a byte slice with SHA-256.
fn digest_bytes(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}
/// Hash a file without loading the complete artifact into memory.
fn digest_file(path: &Path) -> io::Result<String> {
    let mut file = fs::File::open(path)?;
    let mut hasher = Sha256::new();
    let mut buffer = [0; 65536];
    loop {
        let read = file.read(&mut buffer)?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }
    Ok(format!("{:x}", hasher.finalize()))
}
/// Package an immutable release and record a transport checksum for GitHub assets.
fn package_release(releases: &Path, version: &str) -> Result<(), Box<dyn Error>> {
    let archive = releases.join(format!("shopui-{version}-{}.tar.gz", target_name()));
    let file = fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&archive)?;
    let encoder = flate2::write::GzEncoder::new(file, flate2::Compression::default());
    let mut builder = tar::Builder::new(encoder);
    builder.append_dir_all(".", releases.join(version))?;
    builder.into_inner()?.finish()?;
    fs::write(
        archive.with_extension("gz.sha256"),
        format!(
            "{}  {}\n",
            digest_file(&archive)?,
            archive.file_name().unwrap().to_string_lossy()
        ),
    )?;
    println!("archive: {}", archive.display());
    Ok(())
}

mod operations;
use operations::*;

#[cfg(test)]
mod tests {
    use super::*;

    struct Fixture(PathBuf);
    impl Drop for Fixture {
        /// Remove only this test's unique temporary installation tree.
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }
    /// Create an isolated test directory without reading any real installation.
    fn fixture() -> Fixture {
        let path = env::temp_dir().join(format!("shopui-test-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&path).unwrap();
        Fixture(path)
    }
    /// Build a small valid release fixture with required executable and UI files.
    fn artifact(path: &Path, version: &str) {
        fs::create_dir_all(path.join("ui/dist")).unwrap();
        fs::write(path.join("shopui"), "cli").unwrap();
        fs::write(path.join("webshop-ui-server"), "server").unwrap();
        fs::write(path.join("ui/dist/index.html"), "<main>shop</main>").unwrap();
        let manifest = create_manifest(version, path).unwrap();
        write_manifest(path, &manifest);
    }
    /// Persist a fixture manifest and checksum to exercise file verification.
    fn write_manifest(path: &Path, manifest: &Manifest) {
        let bytes = serde_json::to_vec_pretty(manifest).unwrap();
        fs::write(path.join("manifest.json"), &bytes).unwrap();
        fs::write(
            path.join("manifest.json.sha256"),
            format!("{}  manifest.json\n", digest_bytes(&bytes)),
        )
        .unwrap();
    }
    /// Ensure install preserves user data and stages future releases without activating them.
    #[test]
    fn installs_and_stages_without_losing_configuration() {
        let fixture = fixture();
        let source = fixture.0.join("artifact");
        artifact(&source, "v0.1.0");
        let root = fixture.0.join("mounted-home/shopui");
        fs::create_dir_all(&root).unwrap();
        install(&root, &source).unwrap();
        assert!(root.join("bin/shopui").exists());
        assert!(root.join("current/ui/dist/index.html").exists());
        fs::write(root.join("config/ui.env"), "custom secret config").unwrap();
        fs::write(root.join("data/pages/article.html"), "stored html").unwrap();
        let source2 = fixture.0.join("artifact2");
        artifact(&source2, "v0.2.0");
        let stage = stage_release(&root, &source2).unwrap();
        assert_eq!(stage.file_name().unwrap(), "v0.2.0");
        assert!(
            fs::canonicalize(root.join("current"))
                .unwrap()
                .ends_with("v0.1.0")
        );
        assert_eq!(
            fs::read_to_string(root.join("config/ui.env")).unwrap(),
            "custom secret config"
        );
        assert_eq!(
            fs::read_to_string(root.join("data/pages/article.html")).unwrap(),
            "stored html"
        );
        assert!(install(&root, &source).is_err());
    }
    /// Reject tampering, target mismatch, traversal paths and symbolic-link artifacts.
    #[test]
    fn rejects_untrusted_release_paths_and_hashes() {
        let fixture = fixture();
        artifact(&fixture.0, "v0.1.0");
        let mut manifest: Manifest =
            serde_json::from_slice(&fs::read(fixture.0.join("manifest.json")).unwrap()).unwrap();
        verify_manifest(&fixture.0, &manifest).unwrap();
        fs::write(fixture.0.join("shopui"), "tampered").unwrap();
        assert!(verify_manifest(&fixture.0, &manifest).is_err());
        artifact(&fixture.0, "v0.1.0");
        manifest.target = "wrong-architecture".into();
        write_manifest(&fixture.0, &manifest);
        assert!(verify_manifest(&fixture.0, &manifest).is_err());
        manifest.target = target_name();
        manifest.files[0].path = "../escape".into();
        write_manifest(&fixture.0, &manifest);
        assert!(verify_manifest(&fixture.0, &manifest).is_err());
        artifact(&fixture.0, "v0.1.0");
        std::os::unix::fs::symlink("/etc/passwd", fixture.0.join("linked")).unwrap();
        let manifest: Manifest =
            serde_json::from_slice(&fs::read(fixture.0.join("manifest.json")).unwrap()).unwrap();
        assert!(verify_manifest(&fixture.0, &manifest).is_err());
    }
    /// Ensure concurrent installer processes cannot both hold the installation lock.
    #[test]
    fn prevents_concurrent_mutation() {
        let fixture = fixture();
        let guard = operation_lock(&fixture.0).unwrap();
        assert!(operation_lock(&fixture.0).is_err());
        drop(guard);
        assert!(operation_lock(&fixture.0).is_ok());
    }
    /// Build a tarball and independently verify its transport checksum.
    #[test]
    fn packages_release_with_checksum() {
        let fixture = fixture();
        artifact(&fixture.0.join("v0.1.0"), "v0.1.0");
        package_release(&fixture.0, "v0.1.0").unwrap();
        let archive = fixture
            .0
            .join(format!("shopui-v0.1.0-{}.tar.gz", target_name()));
        assert!(archive.exists());
        assert!(
            fs::read_to_string(archive.with_extension("gz.sha256"))
                .unwrap()
                .starts_with(&digest_file(&archive).unwrap())
        );
    }
}

/// Build release binaries with version metadata without changing the caller's environment.
fn run_release_build(
    cwd: &Path,
    version: &str,
    program: &str,
    args: &[&str],
) -> Result<(), Box<dyn Error>> {
    let status = Command::new(program)
        .args(args)
        .env("SHOPUI_RELEASE_VERSION", version)
        .current_dir(cwd)
        .status()?;
    if !status.success() {
        return Err("Rust release build failed".into());
    }
    Ok(())
}

mod publish;
