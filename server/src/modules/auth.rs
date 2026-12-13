//! Authentication bridge: webshop verifies credentials; Redis stores tokens behind an opaque cookie.
use super::session::{self, Session};
use crate::{
    AppState,
    error::{ApiError, unauthorized, unavailable},
};
use axum::{
    Json,
    extract::State,
    http::{HeaderMap, StatusCode, header},
    response::{IntoResponse, Response},
};
use serde::Deserialize;

#[derive(Deserialize, serde::Serialize)]
pub struct Login {
    username: String,
    password: String,
}
#[derive(Deserialize)]
struct Tokens {
    access_token: String,
    refresh_token: String,
    expires_in: u64,
    refresh_expires_in: u64,
}
/// Reject cross-origin writes including login CSRF; only configured browser origins are accepted.
pub fn check_origin(state: &AppState, headers: &HeaderMap) -> Result<(), ApiError> {
    let origin = headers.get(header::ORIGIN).and_then(|v| v.to_str().ok());
    if !state
        .config
        .origins
        .iter()
        .any(|allowed| Some(allowed.as_str()) == origin)
    {
        return Err(ApiError(
            StatusCode::FORBIDDEN,
            "Nguồn request không được phép.",
        ));
    }
    Ok(())
}
/// Convert the documented webshop token response to an expiring server-side session.
async fn token_response(response: reqwest::Response) -> Result<Session, ApiError> {
    if !response.status().is_success() {
        return Err(if response.status() == StatusCode::UNAUTHORIZED {
            unauthorized()
        } else if response.status() == StatusCode::FORBIDDEN {
            ApiError(StatusCode::FORBIDDEN, "Tài khoản không được phép truy cập.")
        } else {
            ApiError(StatusCode::BAD_GATEWAY, "Không thể xác thực với webshop.")
        });
    }
    let bytes = super::proxy::read_bounded(response, 65536).await?;
    let tokens: Tokens = serde_json::from_slice(&bytes).map_err(unavailable)?;
    if tokens.access_token.is_empty()
        || tokens.refresh_token.is_empty()
        || tokens.expires_in == 0
        || tokens.refresh_expires_in == 0
    {
        return Err(unavailable("invalid token contract"));
    }
    let time = session::now();
    Ok(Session {
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        access_until: time.saturating_add(tokens.expires_in),
        expires_at: time.saturating_add(tokens.refresh_expires_in.min(30 * 86400)),
    })
}
/// Forward credentials once, rotate the UI session and return only a Set-Cookie header.
pub async fn login(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(login): Json<Login>,
) -> Result<Response, ApiError> {
    check_origin(&state, &headers)?;
    if login.username.trim().is_empty() || login.password.is_empty() {
        return Err(ApiError(
            StatusCode::BAD_REQUEST,
            "Vui lòng nhập tài khoản và mật khẩu.",
        ));
    }
    let response = state
        .http
        .post(
            state
                .config
                .upstream
                .join("/api/auth/login")
                .map_err(unavailable)?,
        )
        .json(&login)
        .send()
        .await
        .map_err(unavailable)?;
    let session = token_response(response).await?;
    let id = uuid::Uuid::new_v4().to_string();
    session::save(&state, &id, &session).await?;
    if let Ok(old) = session::id(&headers) {
        session::delete(&state, &old).await?;
    }
    Ok((
        StatusCode::NO_CONTENT,
        [
            (
                header::SET_COOKIE,
                session::cookie(&state, &id, session.expires_at - session::now()),
            ),
            (header::CACHE_CONTROL, "no-store".into()),
        ],
    )
        .into_response())
}
/// Refresh an expiring access token under a Redis lock to prevent refresh rotation races.
pub async fn access(state: &AppState, id: &str) -> Result<Session, ApiError> {
    let current = session::load(state, id).await?;
    if current.access_until > session::now() + 15 {
        return Ok(current);
    }
    let key = format!("webshop-ui:refresh-lock:{id}");
    let owner = uuid::Uuid::new_v4().to_string();
    let acquired: Option<String> = redis::cmd("SET")
        .arg(&key)
        .arg(&owner)
        .arg("NX")
        .arg("EX")
        .arg(60)
        .query_async(&mut state.redis.clone())
        .await
        .map_err(unavailable)?;
    if acquired.is_none() {
        return Err(ApiError(
            StatusCode::CONFLICT,
            "Phiên đang được làm mới. Vui lòng thử lại.",
        ));
    }
    let result = refresh_locked(state, id).await;
    let _: Result<i32, _> = redis::Script::new("if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end").key(&key).arg(owner).invoke_async(&mut state.redis.clone()).await;
    result
}
/// Reload inside the lock and rotate both tokens without extending the existing UI session deadline.
async fn refresh_locked(state: &AppState, id: &str) -> Result<Session, ApiError> {
    let current = session::load(state, id).await?;
    if current.access_until > session::now() + 15 {
        return Ok(current);
    }
    let response = state
        .http
        .post(
            state
                .config
                .upstream
                .join("/api/auth/refresh")
                .map_err(unavailable)?,
        )
        .json(&serde_json::json!({"refresh_token":current.refresh_token}))
        .send()
        .await
        .map_err(unavailable)?;
    let mut next = match token_response(response).await {
        Ok(next) => next,
        Err(error) => {
            session::delete(state, id).await?;
            return Err(error);
        }
    };
    next.expires_at = next.expires_at.min(current.expires_at);
    session::replace_existing(state, id, &next).await?;
    Ok(next)
}
/// Revoke the refresh token upstream and always remove the local session/cookie.
pub async fn logout(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Response, ApiError> {
    check_origin(&state, &headers)?;
    if let Ok(id) = session::id(&headers) {
        let existing = session::load(&state, &id).await;
        session::delete(&state, &id).await?;
        if let Ok(existing) = existing {
            let _ = state
                .http
                .post(
                    state
                        .config
                        .upstream
                        .join("/api/auth/logout")
                        .map_err(unavailable)?,
                )
                .json(&serde_json::json!({"refresh_token":existing.refresh_token}))
                .send()
                .await;
        }
    }
    Ok((
        StatusCode::NO_CONTENT,
        [
            (header::SET_COOKIE, session::cookie(&state, "", 0)),
            (header::CACHE_CONTROL, "no-store".into()),
        ],
    )
        .into_response())
}

/// Registration payload matches the documented webshop API; confirmation stays on the browser.
#[derive(Deserialize, serde::Serialize)]
pub struct Register {
    username: String,
    email: String,
    password: String,
}

/// Forward registration with origin protection and return no upstream credentials or private fields.
pub async fn register(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(input): Json<Register>,
) -> Result<Response, ApiError> {
    check_origin(&state, &headers)?;
    if input.username.trim().is_empty()
        || input.email.trim().is_empty()
        || input.password.is_empty()
    {
        return Err(ApiError(
            StatusCode::BAD_REQUEST,
            "Vui lòng nhập đầy đủ thông tin đăng ký.",
        ));
    }
    let response = state
        .http
        .post(
            state
                .config
                .upstream
                .join("/api/auth/register")
                .map_err(unavailable)?,
        )
        .json(&input)
        .send()
        .await
        .map_err(unavailable)?;
    match response.status() {
        status if status.is_success() => Ok((
            StatusCode::NO_CONTENT,
            [(header::CACHE_CONTROL, "no-store")],
        )
            .into_response()),
        StatusCode::CONFLICT => Err(ApiError(StatusCode::CONFLICT, "Tài khoản đã tồn tại.")),
        StatusCode::BAD_REQUEST | StatusCode::UNPROCESSABLE_ENTITY => Err(ApiError(
            StatusCode::BAD_REQUEST,
            "Thông tin đăng ký không hợp lệ.",
        )),
        StatusCode::TOO_MANY_REQUESTS => Err(ApiError(
            StatusCode::TOO_MANY_REQUESTS,
            "Vui lòng thử lại sau.",
        )),
        _ => Err(ApiError(
            StatusCode::BAD_GATEWAY,
            "Không thể đăng ký tài khoản lúc này.",
        )),
    }
}
