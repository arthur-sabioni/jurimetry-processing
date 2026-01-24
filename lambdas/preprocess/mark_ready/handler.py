import os

import boto3


dynamodb = boto3.resource("dynamodb")
PROCESS_TABLE_TMP_NAME = os.environ["PROCESS_TABLE_TMP_NAME"]
process_table_tmp = dynamodb.Table(PROCESS_TABLE_TMP_NAME)


def handler(event, context):
    pre_process_id = event["preProcessId"]

    process_table_tmp.update_item(
        Key={"preProcessId": pre_process_id},
        UpdateExpression="SET #s = :status",
        ExpressionAttributeNames={
            "#s": "status",
        },
        ExpressionAttributeValues={
            ":status": "READY",
        },
    )

    return {
            "preProcessId": pre_process_id,
            "status": "READY",
        }
