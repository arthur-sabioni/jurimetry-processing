import os
import boto3

s3 = boto3.client("s3")
dynamodb = boto3.resource("dynamodb")

JURIMETRY_PROCESS_TMP_BUCKET_NAME = os.environ["JURIMETRY_PROCESS_TMP_BUCKET_NAME"]
JURIMETRY_PROCESS_BUCKET_NAME = os.environ["JURIMETRY_PROCESS_BUCKET_NAME"]
PROCESS_TABLE_TMP_NAME = os.environ["PROCESS_TABLE_TMP_NAME"]
process_table = dynamodb.Table(PROCESS_TABLE_TMP_NAME)


def handler(event, context):
    pre_process_id = event["preProcessId"]
    total_size = 0
    
    print(f"Starting PDF size calculation for preProcessId={pre_process_id}")

    # List objects in tmp bucket
    paginator = s3.get_paginator('list_objects_v2')
    pages = paginator.paginate(
        Bucket=JURIMETRY_PROCESS_TMP_BUCKET_NAME,
        Prefix=f"{pre_process_id}/documents/"
    )
    
    document_count = 0
    
    for page in pages:
        for obj in page.get('Contents', []):
            key = obj['Key']
            # Key format: {pre_process_id}/documents/{document_id}.json
            parts = key.split('/')
            if len(parts) >= 3 and parts[-1].endswith('.json'):
                document_id = parts[-1][:-5]
                pdf_key = f"pdf/{document_id}.pdf"
                
                try:
                    head = s3.head_object(Bucket=JURIMETRY_PROCESS_BUCKET_NAME, Key=pdf_key)
                    size = head['ContentLength']
                    total_size += size
                    document_count += 1
                except Exception as e:
                    print(f"Error getting size for {pdf_key}: {e}")
    
    print(f"Calculated total size: {total_size} bytes for {document_count} documents")

    # Update DynamoDB
    process_table.update_item(
        Key={'preProcessId': pre_process_id},
        UpdateExpression="SET totalPdfSize = :size",
        ExpressionAttributeValues={':size': total_size}
    )
    
    return {
        "preProcessId": pre_process_id,
        "totalPdfSize": total_size,
        "documentCount": document_count
    }
