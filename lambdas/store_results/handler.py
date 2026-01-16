def handler(event, context):
    job_id = event["jobId"]
    tokens = event["estimatedTokens"]

    # In production:
    # - store text in S3
    # - update DynamoDB job record

    return {
        "jobId": job_id,
        "status": "SCRAPED",
        "estimatedTokens": tokens
    }
