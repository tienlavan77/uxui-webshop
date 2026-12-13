//! Redis-backed opaque sessions; tokens remain in server storage and expire with refresh lifetime.
use crate::{
    AppState,
    error::{ApiError, unauthorized, unavailable},
};
use axum::http::{HeaderMap, header};
use redis::AsyncCommands;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
pub struct Session {
    pub access_token: String,
    pub refresh_token: String,
    pub access_until: u64,
    pub expires_at: u64,
}
/// Read Unix seconds to compare absolute token expiration deadlines.
pub fn now() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}
/// Extract a strictly validated random session identifier from the cookie header.
pub fn id(headers: &HeaderMap) -> Result<String, ApiError> {
    let value = headers
        .get(header::COOKIE)
        .and_then(|v| v.to_str().ok())
        .and_then(|s| {
            s.split(';')
                .find_map(|part| part.trim().strip_prefix("webshop_session="))
        })
        .ok_or_else(unauthorized)?;
    uuid::Uuid::parse_str(value).map_err(|_| unauthorized())?;
    Ok(value.into())
}
/// Read an unexpired Redis session, failing closed on Redis errors or malformed data.
pub async fn load(state: &AppState, id: &str) -> Result<Session, ApiError> {
    let value: Option<String> = state
        .redis
        .clone()
        .get(format!("webshop-ui:session:{id}"))
        .await
        .map_err(unavailable)?;
    let session: Session =
        serde_json::from_str(&value.ok_or_else(unauthorized)?).map_err(unavailable)?;
    if session.expires_at <= now() {
        return Err(unauthorized());
    }
    Ok(session)
}
/// Persist tokens with a bounded TTL; expired sessions cannot be resurrected.
pub async fn save(state: &AppState, id: &str, session: &Session) -> Result<(), ApiError> {
    let ttl = session.expires_at.saturating_sub(now());
    if ttl == 0 {
        return Err(unauthorized());
    }
    let _: () = state
        .redis
        .clone()
        .set_ex(
            format!("webshop-ui:session:{id}"),
            serde_json::to_string(session).map_err(unavailable)?,
            ttl,
        )
        .await
        .map_err(unavailable)?;
    Ok(())
}
/// Delete the UI session independently of upstream logout availability.
pub async fn delete(state: &AppState, id: &str) -> Result<(), ApiError> {
    let _: usize = state
        .redis
        .clone()
        .del(format!("webshop-ui:session:{id}"))
        .await
        .map_err(unavailable)?;
    Ok(())
}
/// Construct the HttpOnly cookie, using HTTPS-only cookies by default.
pub fn cookie(state: &AppState, id: &str, ttl: u64) -> String {
    format!(
        "webshop_session={id}; Path=/; HttpOnly; SameSite=Lax; Max-Age={ttl}{}",
        if state.config.secure { "; Secure" } else { "" }
    )
}

/// Update refreshed credentials only while the original session still exists; logout cannot be undone.
pub async fn replace_existing(
    state: &AppState,
    id: &str,
    session: &Session,
) -> Result<(), ApiError> {
    let ttl = session.expires_at.saturating_sub(now());
    if ttl == 0 {
        return Err(unauthorized());
    }
    let updated: i32 = redis::Script::new("if redis.call('exists', KEYS[1]) == 1 then redis.call('set', KEYS[1], ARGV[1], 'EX', ARGV[2]); return 1 else return 0 end")
        .key(format!("webshop-ui:session:{id}"))
        .arg(serde_json::to_string(session).map_err(unavailable)?)
        .arg(ttl)
        .invoke_async(&mut state.redis.clone()).await.map_err(unavailable)?;
    if updated == 0 {
        return Err(unauthorized());
    }
    Ok(())
}
