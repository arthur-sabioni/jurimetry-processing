import json
import os


def get_user_id_from_event(event):
    request_context = event.get("requestContext", {}) or {}
    authorizer = request_context.get("authorizer", {}) or {}

    claims = {}
    if "claims" in authorizer:
        claims = authorizer.get("claims") or {}
    elif "jwt" in authorizer:
        jwt = authorizer.get("jwt") or {}
        claims = jwt.get("claims") or {}

    user_id = (
        claims.get("sub")
        or claims.get("cognito:username")
        or authorizer.get("principalId")
    )

    if not user_id and os.environ.get("ENV") == "dev":
        user_id = "dev"

    print(
        "authorization_debug",
        json.dumps(
            {
                "has_authorizer": bool(authorizer),
                "has_claims": bool(claims),
                "claims_keys": list(claims.keys()) if isinstance(claims, dict) else None,
                "has_user_id": bool(user_id),
            }
        ),
    )

    return user_id

