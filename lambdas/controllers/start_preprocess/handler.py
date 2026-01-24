import json
import uuid
import boto3
import os
import time
import datetime

from authorization import get_user_id_from_event
from response import build_response


sfn = boto3.client("stepfunctions")
dynamodb = boto3.resource("dynamodb")
STATE_MACHINE_ARN = os.environ["STATE_MACHINE_ARN"]
PROCESS_TABLE_TMP_NAME = os.environ["PROCESS_TABLE_TMP_NAME"]
process_table_tmp = dynamodb.Table(PROCESS_TABLE_TMP_NAME)


def handler(event, context):
    body = json.loads(event.get("body", "{}"))

    user_id = get_user_id_from_event(event)

    if not user_id:
        print("authorization_failed", json.dumps({"endpoint": "start_preprocess"}))
        return build_response(401, {"error": "Unauthorized"})

    if "searchTerm" not in body:
        return build_response(400, {"error": "Missing 'searchTerm' in request body"})

    max_documents_raw = body.get("maxDocuments")
    max_documents = None
    if max_documents_raw is not None:
        try:
            max_documents = int(max_documents_raw)
            if max_documents <= 0:
                raise ValueError("maxDocuments must be a positive integer")
        except (TypeError, ValueError):
            return build_response(
                400,
                {"error": "Invalid 'maxDocuments', must be a positive integer"},
            )

    pre_process_id = str(uuid.uuid4())
    search_term = body["searchTerm"]
    now = int(time.time())

    item = {
        "jobId": pre_process_id,
        "preProcessId": pre_process_id,
        "userId": user_id,
        "status": "STARTED",
        "searchTerm": search_term,
        "createdAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "expiresAt": now + 86400,
    }
    if max_documents is not None:
        item["maxDocuments"] = max_documents

    process_table_tmp.put_item(Item=item)

    sfn_input = {
        "jobId": pre_process_id,
        "preProcessId": pre_process_id,
        "searchTerm": search_term,
    }
    if max_documents is not None:
        sfn_input["maxDocuments"] = max_documents

    sfn.start_execution(
        stateMachineArn=STATE_MACHINE_ARN,
        input=json.dumps(sfn_input),
    )

    return build_response(200, {"preProcessId": pre_process_id})
