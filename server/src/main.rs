//! UI server entry point: initializes Redis, a fixed webshop client and module routes.
mod config;
mod error;
mod modules;

use axum::{
    Router,
    extract::DefaultBodyLimit,
    routing::{get, post},
};
use config::Config;
use std::{sync::Arc, time::Duration};
use tower_http::services::{ServeDir, ServeFile};

#[derive(Clone)]
pub struct AppState {
    pub config: Arc<Config>,
    pub http: reqwest::Client,
    pub redis: redis::aio::ConnectionManager,
}

/// Initialize Redis and serve static UI plus authenticated API bridge routes.
#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let config = Arc::new(Config::from_env()?);
    let redis = redis::Client::open(config.redis.as_str())?
        .get_connection_manager()
        .await?;
    let http = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(20))
        .build()?;
    let state = AppState {
        config: config.clone(),
        http,
        redis,
    };
    let api = Router::new()
        .route("/api/auth/register", post(modules::auth::register))
        .route("/api/auth/login", post(modules::auth::login))
        .route("/api/auth/logout", post(modules::auth::logout))
        .route("/api/{*path}", axum::routing::any(modules::proxy::forward))
        .layer(DefaultBodyLimit::max(65536));
    let app = Router::new()
        .merge(api)
        .route("/health", get(health))
        .route_service("/register", ServeFile::new(config.dist.join("index.html")))
        .route_service(
            "/forgot-password",
            ServeFile::new(config.dist.join("index.html")),
        )
        .route_service("/login", ServeFile::new(config.dist.join("index.html")))
        .route_service("/admin", ServeFile::new(config.dist.join("index.html")))
        .route_service(
            "/admin/{*path}",
            ServeFile::new(config.dist.join("index.html")),
        )
        .fallback_service(ServeDir::new(&config.dist))
        .with_state(state);
    let listener = tokio::net::TcpListener::bind(config.address).await?;
    println!("webshop UI server listening on http://{}", config.address);
    axum::serve(listener, app).await?;
    Ok(())
}

/// Report process health without exposing configuration or credentials.
async fn health() -> &'static str {
    "ok"
}
