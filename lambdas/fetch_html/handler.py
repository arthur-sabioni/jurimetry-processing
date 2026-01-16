import json

def handler(event, context):
    """
    Dummy HTML fetcher.
    In production, replace this with requests.get(url).text
    """

    job_id = event["jobId"]
    url = event["url"]

    html = f"""
    <html>
      <body>
        <h1>Dummy Page</h1>
        <p>This is scraped content from {url}</p>
      </body>
    </html>
    """

    return {
        "jobId": job_id,
        "html": html
    }
