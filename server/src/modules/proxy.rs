//! Route-allowlisted webshop proxy: strips browser credentials, injects Redis token and bounds payloads.
use super::{auth, session};
use crate::{
    AppState,
    error::{ApiError, unauthorized, unavailable},
};
use axum::{
    body::{Body, to_bytes},
    extract::{Request, State},
    http::{StatusCode, header},
    response::{IntoResponse, Response},
};

/// Match only documented methods and segment templates; deny encoded path traversal.
pub fn allowed(method: &str, path: &str) -> bool {
    matches_inventory(method, path, include_str!("routes.json"))
}

/// Match a trusted embedded inventory without resolving user input as a URL.
fn matches_inventory(method: &str, path: &str, inventory: &str) -> bool {
    if path.contains('%') || path.contains('\\') || path.split('/').any(|s| s == "." || s == "..") {
        return false;
    }
    let routes: Vec<[String; 2]> =
        serde_json::from_str(inventory).expect("embedded route inventory");
    routes.iter().any(|route| {
        route[0] == method && {
            let pattern: Vec<_> = route[1].split('/').collect();
            let actual: Vec<_> = path.split('/').collect();
            pattern.len() == actual.len()
                && pattern.iter().zip(actual).all(|(p, a)| {
                    *p == a || (p.starts_with('{') && p.ends_with('}') && !a.is_empty())
                })
        }
    })
}
/// Bound upstream payloads regardless of Content-Length before returning them to the browser.
pub async fn read_bounded(
    mut response: reqwest::Response,
    max: usize,
) -> Result<Vec<u8>, ApiError> {
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(unavailable)? {
        if body.len().saturating_add(chunk.len()) > max {
            return Err(ApiError(
                StatusCode::BAD_GATEWAY,
                "Phản hồi webshop vượt giới hạn.",
            ));
        }
        body.extend_from_slice(&chunk);
    }
    Ok(body)
}
/// Forward authenticated API requests to the fixed origin, preserving safe status/content headers only.
pub async fn forward(
    State(state): State<AppState>,
    request: Request,
) -> Result<Response, ApiError> {
    let (parts, body) = request.into_parts();
    let path = parts.uri.path();
    if !allowed(parts.method.as_str(), path) {
        return Err(ApiError(StatusCode::NOT_FOUND, "API không được hỗ trợ."));
    }
    if !["GET", "HEAD", "OPTIONS"].contains(&parts.method.as_str()) {
        auth::check_origin(&state, &parts.headers)?;
    }
    let public = matches_inventory(
        parts.method.as_str(),
        path,
        include_str!("public_routes.json"),
    );
    let id = if public {
        None
    } else {
        Some(session::id(&parts.headers)?)
    };
    let credentials = match &id {
        Some(id) => Some(auth::access(&state, id).await?),
        None => None,
    };
    let bytes = to_bytes(body, 11 * 1024 * 1024)
        .await
        .map_err(|_| ApiError(StatusCode::PAYLOAD_TOO_LARGE, "Request vượt giới hạn."))?;
    let mut url = state.config.upstream.clone();
    url.set_path(path);
    url.set_query(parts.uri.query());
    let mut upstream = state.http.request(parts.method, url).body(bytes);
    if let Some(credentials) = credentials {
        upstream = upstream.bearer_auth(credentials.access_token);
    }
    for name in [header::CONTENT_TYPE, header::ACCEPT] {
        if let Some(value) = parts.headers.get(&name) {
            upstream = upstream.header(name, value);
        }
    }
    let response = upstream.send().await.map_err(unavailable)?;
    let status = response.status();
    if status == StatusCode::UNAUTHORIZED {
        if let Some(id) = &id {
            session::delete(&state, id).await?;
        }
        return Err(unauthorized());
    }
    if !status.is_success() {
        return Err(ApiError(
            status,
            match status {
                StatusCode::FORBIDDEN => "Bạn không có quyền thực hiện thao tác này.",
                StatusCode::NOT_FOUND => "Không tìm thấy dữ liệu.",
                StatusCode::CONFLICT => "Dữ liệu đã thay đổi hoặc thao tác xung đột.",
                StatusCode::BAD_REQUEST => "Dữ liệu gửi lên không hợp lệ.",
                _ => "Webshop không thể xử lý yêu cầu.",
            },
        ));
    }
    let content_type = response.headers().get(header::CONTENT_TYPE).cloned();
    let request_id = response.headers().get("x-request-id").cloned();
    let bytes = read_bounded(response, 16 * 1024 * 1024).await?;
    let mut response = (status, Body::from(bytes)).into_response();
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, "no-store".parse().unwrap());
    if let Some(value) = content_type {
        response.headers_mut().insert(header::CONTENT_TYPE, value);
    }
    if let Some(value) = request_id {
        response.headers_mut().insert("x-request-id", value);
    }
    Ok(response)
}

#[cfg(test)]
mod tests {
    use super::*;
    /// Verify allowlist rejects arbitrary URLs, token endpoints and traversal.
    #[test]
    fn confines_proxy_routes() {
        assert!(allowed("GET", "/api/me"));
        assert!(allowed("GET", "/api/admin/products/123"));
        assert!(allowed("GET", "/api/admin/coupons"));
        assert!(allowed("PATCH", "/api/admin/coupons/123"));
        assert!(!allowed("GET", "/api/auth/refresh"));
        assert!(!allowed("POST", "/api/auth/login"));
        assert!(!allowed("DELETE", "/api/admin/payments"));
        assert!(!allowed("GET", "/api/admin/products/%2e%2e"));
    }
}
