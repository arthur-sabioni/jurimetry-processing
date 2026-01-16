import json
import uuid
import boto3
import os

sfn = boto3.client("stepfunctions")
STATE_MACHINE_ARN = os.environ["STATE_MACHINE_ARN"]

def handler(event, context):
    body = json.loads(event.get("body", "{}"))

    if "url" not in body:
        return {
            "statusCode": 400,
            "body": json.dumps({"error": "Missing 'url' in request body"})
        }

    job_id = str(uuid.uuid4())

    sfn.start_execution(
        stateMachineArn=STATE_MACHINE_ARN,
        input=json.dumps({
            "jobId": job_id,
            "url": body["url"]
        })
    )

    return {
        "statusCode": 200,
        "headers": {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Headers": "Content-Type,Authorization",
            "Access-Control-Allow-Methods": "POST,OPTIONS"
        },
        "body": json.dumps({
            "jobId": job_id
        })
    }
