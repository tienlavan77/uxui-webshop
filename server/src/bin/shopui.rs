//! Binary entry point for the modular shopui release and installation CLI.
#[path = "../cli/mod.rs"]
mod cli;

/// Dispatch the CLI without introducing a server runtime on the VPS.
fn main() -> Result<(), Box<dyn std::error::Error>> {
    cli::main()
}
