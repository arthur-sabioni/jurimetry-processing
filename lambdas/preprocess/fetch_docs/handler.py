import os
import json
from typing import Any, Dict, List, Optional

import boto3
import requests

dynamodb = boto3.resource("dynamodb")
s3 = boto3.client("s3")
PROCESS_TABLE_TMP_NAME = os.environ["PROCESS_TABLE_TMP_NAME"]
JURIMETRY_PROCESS_TMP_BUCKET_NAME = os.environ["JURIMETRY_PROCESS_TMP_BUCKET_NAME"]
process_table_tmp = dynamodb.Table(PROCESS_TABLE_TMP_NAME)

BASE_URL = (
    "https://acordaos.economia.gov.br/solr/acordaos2_shard12_replica_n133/browse"
    "?wt=json&start={start}&q={searchTerm}"
)


def save_doc_to_s3(pre_process_id: str, doc: Dict[str, Any]) -> Dict[str, str]:
    """Saves a single document to S3 and returns its metadata."""
    # Remove fields if they exist
    doc.pop("conteudo_txt", None)
    doc.pop("decisao_txt", None)
    
    document_id = doc.get("conteudo_id_s")
    pdf_file_name = doc.get("nome_arquivo_pdf_s")
    if not document_id:
        print(f"Skipping document without conteudo_id_s: {doc.keys()}")
        return {}
        
    s3_key = f"{pre_process_id}/documents/{document_id}.json"
    
    try:
        s3.put_object(
            Bucket=JURIMETRY_PROCESS_TMP_BUCKET_NAME,
            Key=s3_key,
            Body=json.dumps(doc, ensure_ascii=False),
            ContentType="application/json"
        )
        return {
            "id": document_id,
            "s3Key": s3_key,
            "bucket": JURIMETRY_PROCESS_TMP_BUCKET_NAME,
            "pdfFileName": pdf_file_name,
        }
    except Exception as e:
        print(f"Error saving document {document_id} to S3: {e!r}")
        return {}


def fetch_documents(pre_process_id: str, encoded_query: str, max_documents: Optional[int]) -> List[Dict[str, str]]:
    saved_docs_metadata: List[Dict[str, str]] = []
    total_fetched = 0
    PAGE_SIZE = 10
    MAX_HARD_LIMIT = 1000
    start = 0
    page_idx = 1

    if max_documents is None:
        effective_max = MAX_HARD_LIMIT
    else:
        if max_documents > MAX_HARD_LIMIT:
            print(f"maxDocuments capped from {max_documents} to {MAX_HARD_LIMIT}")
        effective_max = min(max_documents, MAX_HARD_LIMIT)

    try:
        while total_fetched < effective_max:
            url = BASE_URL.format(start=start, searchTerm=encoded_query)
            print(f"Fetching page idx={page_idx} start={start} url={url}")

            response = requests.get(url, timeout=30)
            response.raise_for_status()

            data = response.json()
            response_obj = data.get("response")

            if not isinstance(response_obj, dict):
                print(f"Invalid response object at page idx={page_idx}")
                break

            docs = response_obj.get("docs")

            if not isinstance(docs, list) or not docs:
                print(f"No documents found at page idx={page_idx}")
                break

            print(f"Page idx={page_idx} docs_count={len(docs)}")

            for doc in docs:
                if not isinstance(doc, dict):
                    continue

                metadata = save_doc_to_s3(pre_process_id, doc)
                if metadata:
                    saved_docs_metadata.append(metadata)
                    total_fetched += 1

                if total_fetched >= effective_max:
                    break

            update_document_count(pre_process_id, total_fetched)

            start += PAGE_SIZE
            page_idx += 1

    except Exception as exc:
        print(f"Error fetching data preProcessId={pre_process_id}: {exc!r}")
        raise

    print(f"Finished fetching preProcessId={pre_process_id} total_documents={total_fetched}")
    update_status_final(pre_process_id, total_fetched)
    return saved_docs_metadata


def update_document_count(pre_process_id: str, doc_count: int) -> None:
    process_table_tmp.update_item(
        Key={"preProcessId": pre_process_id},
        UpdateExpression="SET #docCount = :docCount",
        ExpressionAttributeNames={
            "#docCount": "documentCount",
        },
        ExpressionAttributeValues={
            ":docCount": doc_count,
        },
    )


def update_status_final(pre_process_id: str, doc_count: int) -> None:
    process_table_tmp.update_item(
        Key={"preProcessId": pre_process_id},
        UpdateExpression="SET #s = :status, #docCount = :docCount",
        ExpressionAttributeNames={
            "#s": "status",
            "#docCount": "documentCount",
        },
        ExpressionAttributeValues={
            ":status": "FETCHED",
            ":docCount": doc_count,
        },
    )
    print(f"Updated DynamoDB preProcessId={pre_process_id} status=FETCHED")


def handler(event, context):
    pre_process_id = event["preProcessId"]
    raw_search_term = event["searchTerm"]
    max_documents = event.get("maxDocuments")
    if max_documents is not None:
        max_documents = int(max_documents)

    print(f"Start execution preProcessId={pre_process_id} raw_search_term={raw_search_term!r} max_documents={max_documents}")

    saved_docs_metadata = fetch_documents(pre_process_id, raw_search_term, max_documents)

    return {
        "preProcessId": pre_process_id,
        "status": "FETCHED",
        "searchTerm": raw_search_term,
        "documents": saved_docs_metadata, # Return metadata for Map state to iterate
    }
