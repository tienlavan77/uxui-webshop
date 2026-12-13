//! Validated environment configuration for the UI server and fixed webshop origin.
use std::{env, net::SocketAddr, path::PathBuf};

pub struct Config {
    pub address: SocketAddr,
    pub dist: PathBuf,
    pub upstream: reqwest::Url,
    pub redis: String,
    pub origins: Vec<String>,
    pub secure: bool,
}
impl Config {
    /// Read environment settings, refusing unsafe origin or cookie configuration.
    pub fn from_env() -> Result<Self, Box<dyn std::error::Error>> {
        let upstream = reqwest::Url::parse(
            &env::var("WEBSHOP_URL").unwrap_or("http://127.0.0.1:3400".into()),
        )?;
        if !["http", "https"].contains(&upstream.scheme())
            || upstream.host_str().is_none()
            || upstream.path() != "/"
            || upstream.query().is_some()
            || upstream.fragment().is_some()
            || !upstream.username().is_empty()
            || upstream.password().is_some()
        {
            return Err("WEBSHOP_URL must be a plain HTTP(S) origin".into());
        }
        let secure = env::var("UI_COOKIE_SECURE")
            .unwrap_or("false".into())
            .parse::<bool>()?;
        let origins = env::var("UI_ORIGINS")
            .unwrap_or("http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://192.168.1.181:5174,http://127.0.0.1:3030".into())
            .split(',')
            .map(|s| s.trim().to_owned())
            .collect::<Vec<_>>();
        for origin in &origins {
            let parsed = reqwest::Url::parse(origin)?;
            if parsed.origin().ascii_serialization() != *origin
                || (secure && parsed.scheme() != "https")
            {
                return Err(
                    "UI_ORIGINS must contain exact origins; HTTPS required with secure cookies"
                        .into(),
                );
            }
        }
        Ok(Self {
            address: env::var("UI_SERVER_ADDR")
                .unwrap_or("127.0.0.1:3030".into())
                .parse()?,
            dist: env::var("UI_DIST_DIR")
                .map(PathBuf::from)
                .unwrap_or("ui/dist".into()),
            upstream,
            redis: env::var("REDIS_URL").unwrap_or("redis://127.0.0.1:6379/".into()),
            origins,
            secure,
        })
    }
}
