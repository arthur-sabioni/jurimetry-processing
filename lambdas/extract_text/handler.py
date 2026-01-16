import re

def handler(event, context):
    """
    Dummy HTML → text extractor.
    """

    job_id = event["jobId"]
    html = event["html"]

    # extremely naive "extraction"
    text = re.sub(r"<[^>]+>", " ", html)
    text = re.sub(r"\s+", " ", text).strip()

    return {
        "jobId": job_id,
        "text": text
    }
