from typing import Any, Dict
import urllib.request
import os

import boto3
from botocore.exceptions import ClientError


PDF_BASE_URL = "https://acordaos.economia.gov.br/acordaos2/pdfs/processados/"
USER_AGENT = "Mozilla/5.0 (compatible; ChebliBot/1.0; +https://example.local)"
MIN_PDF_SIZE_BYTES = 1000

JURIMETRY_PROCESS_BUCKET_NAME = os.environ["JURIMETRY_PROCESS_BUCKET_NAME"]

s3 = boto3.client("s3")


def handler(event, context):
    pre_process_id = event["preProcessId"]
    document: Dict[str, Any] = event.get("document") or {}

    if not isinstance(document, dict):
        raise ValueError("Expected 'document' to be a dict")

    document_id = document.get("id")
    if not document_id:
        raise ValueError("Missing 'id' in document metadata")

    pdf_file_name = document.get("pdfFileName")
    if not pdf_file_name:
        raise ValueError("Missing 'pdfFileName' in document metadata")

    pdf_s3_key = f"pdf/{document_id}.pdf"

    try:
        s3.head_object(
            Bucket=JURIMETRY_PROCESS_BUCKET_NAME,
            Key=pdf_s3_key,
        )
        print(
            f"[download_pdfs] preProcessId={pre_process_id} document_id={document_id} "
            f"pdf already exists at s3://{JURIMETRY_PROCESS_BUCKET_NAME}/{pdf_s3_key}"
        )
        return {
            "preProcessId": pre_process_id,
            "documentId": document_id,
            "bucket": JURIMETRY_PROCESS_BUCKET_NAME,
            "pdfKey": pdf_s3_key,
        }
    except ClientError as e:
        code = e.response.get("Error", {}).get("Code")
        if code not in ("404", "NotFound", "NoSuchKey"):
            raise

    url = f"{PDF_BASE_URL}{pdf_file_name}"
    print(f"[download_pdfs] preProcessId={pre_process_id} document_id={document_id} url={url}")

    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
        },
    )

    with urllib.request.urlopen(req) as response:
        if response.status != 200:
            raise Exception(
                f"Failed to download PDF for document_id={document_id}, "
                f"status={response.status}"
            )
        pdf_bytes = response.read()
        if len(pdf_bytes) < MIN_PDF_SIZE_BYTES:
            raise Exception(
                f"Downloaded PDF for document_id={document_id} is too small "
                f"({len(pdf_bytes)} bytes)"
            )

    s3.put_object(
        Bucket=JURIMETRY_PROCESS_BUCKET_NAME,
        Key=pdf_s3_key,
        Body=pdf_bytes,
        ContentType="application/pdf",
    )

    return {
        "preProcessId": pre_process_id,
        "documentId": document_id,
        "bucket": JURIMETRY_PROCESS_BUCKET_NAME,
        "pdfKey": pdf_s3_key,
    }
