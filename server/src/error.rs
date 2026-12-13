//! Sanitized HTTP errors: upstream credentials and internal details never reach clients.
use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};

pub struct ApiError(pub StatusCode, pub &'static str);
impl IntoResponse for ApiError {
    /// Serialize a safe UI error with a meaningful HTTP status.
    fn into_response(self) -> Response {
        (
            self.0,
            [("cache-control", "no-store")],
            Json(serde_json::json!({"error":{"message":self.1}})),
        )
            .into_response()
    }
}
/// Map infrastructure errors to a fail-closed service unavailable response.
pub fn unavailable(_: impl std::fmt::Display) -> ApiError {
    ApiError(
        StatusCode::SERVICE_UNAVAILABLE,
        "Dịch vụ tạm thời không khả dụng.",
    )
}
/// Return a session authentication failure without disclosing tokens.
pub fn unauthorized() -> ApiError {
    ApiError(
        StatusCode::UNAUTHORIZED,
        "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.",
    )
}
