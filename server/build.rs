//! Record the compiler target and release version for portable, verifiable CLI artifacts.

/// Export build metadata and rebuild when the release version changes.
fn main() {
    println!("cargo:rerun-if-env-changed=SHOPUI_RELEASE_VERSION");
    println!(
        "cargo:rustc-env=SHOPUI_BUILD_TARGET={}",
        std::env::var("TARGET").expect("Cargo target")
    );
    println!(
        "cargo:rustc-env=SHOPUI_RELEASE_VERSION={}",
        std::env::var("SHOPUI_RELEASE_VERSION")
            .unwrap_or_else(|_| std::env::var("CARGO_PKG_VERSION").expect("package version"))
    );
}
