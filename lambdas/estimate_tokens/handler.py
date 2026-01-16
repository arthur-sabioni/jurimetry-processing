def estimate_tokens(text: str) -> int:
    """
    Very rough heuristic:
    ~4 characters per token (acceptable for estimation)
    """
    return max(1, len(text) // 4)

def handler(event, context):
    job_id = event["jobId"]
    text = event["text"]

    tokens = estimate_tokens(text)

    return {
        "jobId": job_id,
        "text": text,
        "estimatedTokens": tokens
    }
