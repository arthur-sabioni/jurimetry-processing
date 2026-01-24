import json
import os
from decimal import Decimal

import boto3

from authorization import get_user_id_from_event
from response import build_response


dynamodb = boto3.resource("dynamodb")
PROCESS_TABLE_TMP_NAME = os.environ["PROCESS_TABLE_TMP_NAME"]
process_table_tmp = dynamodb.Table(PROCESS_TABLE_TMP_NAME)


def handler(event, context):
    user_id = get_user_id_from_event(event)

    if not user_id:
        print("authorization_failed", json.dumps({"endpoint": "get_preprocess_status"}))
        return build_response(401, {"error": "Unauthorized"})

    path_params = event.get("pathParameters") or {}
    pre_process_id = path_params.get("preProcessId")

    if not pre_process_id:
        return build_response(400, {"error": "Missing 'preProcessId' in path"})

    resp = process_table_tmp.get_item(
        Key={"preProcessId": pre_process_id},
    )

    item = resp.get("Item")
    if not item:
        return build_response(404, {"error": "Pre-process not found"})

    if item.get("userId") != user_id:
        return build_response(403, {"error": "Forbidden"})

    status = item.get("status")
    search_term = item.get("searchTerm")
    document_count = item.get("documentCount")
    if isinstance(document_count, Decimal):
        document_count = int(document_count)
    created_at = item.get("createdAt")

    return build_response(
        200,
        {
            "preProcessId": pre_process_id,
            "status": status,
            "searchTerm": search_term,
            "documentCount": document_count,
            "createdAt": created_at,
        },
    )
