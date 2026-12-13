//! GitHub publication: validate immutable source, atomically push Git refs and publish draft assets.
use super::*;
const REPOSITORY: &str = "tienlavan77/uxui-webshop";

/// Accept HTTPS, normal SSH and configured GitHub SSH aliases for the exact repository.
fn is_webshop_origin(remote: &str) -> bool {
    let normalized = remote.trim().trim_end_matches('/').trim_end_matches(".git");
    let repository = "tienlavan77/uxui-webshop";
    normalized == format!("https://github.com/{repository}")
        || normalized == format!("git@github.com:{repository}")
        || normalized == format!("git@github.com-tienlavan77:{repository}")
}
pub struct Publication {
    head: String,
    branch: String,
}

/// Capture trusted command output and stop on command failure without exposing credentials.
fn output(root: &Path, program: &str, args: &[&str]) -> Result<String, Box<dyn Error>> {
    let result = Command::new(program)
        .args(args)
        .current_dir(root)
        .output()?;
    if !result.status.success() {
        let stderr = String::from_utf8_lossy(&result.stderr).trim().to_owned();
        let stdout = String::from_utf8_lossy(&result.stdout).trim().to_owned();
        return Err(format!(
            "{program} failed during release preflight ({}): {} {}",
            result.status, stderr, stdout
        )
        .into());
    }
    Ok(String::from_utf8(result.stdout)?.trim().to_owned())
}

/// Require a clean attached branch, expected remote, absent tag/release and GitHub authentication.
pub fn preflight(root: &Path, version: &str) -> Result<Publication, Box<dyn Error>> {
    if !output(
        root,
        "git",
        &["status", "--porcelain", "--untracked-files=all"],
    )?
    .is_empty()
    {
        return Err("commit all source changes before --publish".into());
    }
    let branch = output(root, "git", &["symbolic-ref", "--short", "HEAD"])?;
    let head = output(root, "git", &["rev-parse", "HEAD"])?;
    let remote = output(root, "git", &["remote", "get-url", "origin"])?;
    if !is_webshop_origin(&remote) {
        return Err("origin is not the webshop UI repository".into());
    }
    output(root, "gh", &["auth", "status"])?;
    let local_tags = output(root, "git", &["tag", "--list", version])?;
    let remote_tags = output(
        root,
        "git",
        &[
            "ls-remote",
            "--tags",
            "origin",
            &format!("refs/tags/{version}"),
        ],
    )?;
    if !local_tags.is_empty() || !remote_tags.is_empty() {
        return Err("release tag already exists; use a new version".into());
    }
    let releases = output(
        root,
        "gh",
        &[
            "api",
            "--paginate",
            "--slurp",
            &format!("repos/{REPOSITORY}/releases?per_page=100"),
        ],
    )?;
    let pages: Vec<Vec<serde_json::Value>> = serde_json::from_str(&releases)?;
    if pages
        .iter()
        .flatten()
        .any(|release| release["tag_name"].as_str() == Some(version))
    {
        return Err("GitHub release already exists".into());
    }
    Ok(Publication { head, branch })
}

/// Upload all artifacts to a draft, then publish only after successful upload; never force refs.
pub fn publish(root: &Path, version: &str, source: &Publication) -> Result<(), Box<dyn Error>> {
    if output(root, "git", &["rev-parse", "HEAD"])? != source.head
        || output(root, "git", &["symbolic-ref", "--short", "HEAD"])? != source.branch
        || !output(
            root,
            "git",
            &["status", "--porcelain", "--untracked-files=all"],
        )?
        .is_empty()
    {
        return Err("source changed during build; refusing publication".into());
    }
    run(
        root,
        "git",
        &[
            "tag",
            "-a",
            version,
            &source.head,
            "-m",
            &format!("Shopui {version}"),
        ],
    )?;
    let branch_ref = format!("refs/heads/{}:refs/heads/{}", source.branch, source.branch);
    run(
        root,
        "git",
        &[
            "push",
            "--atomic",
            "origin",
            &branch_ref,
            &format!("refs/tags/{version}:refs/tags/{version}"),
        ],
    )?;
    let release = root.join("releases");
    let bootstrap_name = format!("shopui-{}-{}", env::consts::OS, env::consts::ARCH);
    let bootstrap = release.join(&bootstrap_name);
    copy_file(&release.join(version).join("shopui"), &bootstrap)?;
    let checksum = release.join(format!("{bootstrap_name}.sha256"));
    fs::write(
        &checksum,
        format!("{}  {bootstrap_name}\n", digest_file(&bootstrap)?),
    )?;
    let archive = release.join(format!("shopui-{version}-{}.tar.gz", target_name()));
    let assets = [
        archive.clone(),
        archive.with_extension("gz.sha256"),
        bootstrap,
        checksum,
        release.join(version).join("manifest.json"),
        release.join(version).join("manifest.json.sha256"),
    ];
    run(
        root,
        "gh",
        &[
            "release",
            "create",
            version,
            "--repo",
            REPOSITORY,
            "--verify-tag",
            "--draft",
            "--generate-notes",
        ],
    )?;
    let mut args = vec![
        "release".to_owned(),
        "upload".into(),
        version.into(),
        "--repo".into(),
        REPOSITORY.into(),
    ];
    args.extend(assets.iter().map(|p| p.to_string_lossy().to_string()));
    run(
        root,
        "gh",
        &args.iter().map(String::as_str).collect::<Vec<_>>(),
    )?;
    run(
        root,
        "gh",
        &[
            "release",
            "edit",
            version,
            "--repo",
            REPOSITORY,
            "--draft=false",
        ],
    )?;
    println!("published https://github.com/{REPOSITORY}/releases/tag/{version}");
    Ok(())
}
