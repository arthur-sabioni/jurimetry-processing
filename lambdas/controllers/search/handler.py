import json
import urllib.request

from response import build_response

BASE_URL_TEMPLATE = (
    "https://acordaos.economia.gov.br/solr/acordaos2_shard12_replica_n133/browse"
    "?wt=json&start=0&rows=10&q={searchTerm}"
)
PDF_BASE_URL = "https://acordaos.economia.gov.br/acordaos2/pdfs/processados/"


def extract_title_from_ementa(ementa: str) -> str:
    if not ementa:
        return ""
    lower = ementa.lower()
    marker = "assunto:"
    idx = lower.find(marker)
    if idx == -1:
        return ""
    start = idx + len(marker)
    while start < len(ementa) and ementa[start] in (" ", "\t"):
        start += 1
    end = ementa.find("\n", start)
    if end == -1:
        end = len(ementa)
    return ementa[start:end].strip()


def handler(event, context):
    try:
        query_params = event.get("queryStringParameters", {})
        if query_params is None:
            query_params = {}
            
        search_term = query_params.get("searchTerm", "")

        if not search_term:
            return build_response(400, {"error": "Missing searchTerm parameter"})
        
        url = BASE_URL_TEMPLATE.format(searchTerm=search_term)
        print(f"Fetching URL: {url}")
        
        req = urllib.request.Request(url)
        with urllib.request.urlopen(req, timeout=10) as response:
            if response.status != 200:
                 raise Exception(f"Solr returned status {response.status}")
            data = json.loads(response.read().decode('utf-8'))
            
        response_obj = data.get("response", {})
        num_found = response_obj.get("numFound", 0)
        docs = response_obj.get("docs", [])

        results = []
        for doc in docs:
            ementa = doc.get("ementa_s", "") or ""
            title = extract_title_from_ementa(ementa)
            if not title:
                title = doc.get("nome_arquivo_s", "") or ""
            pdf_file_name = doc.get("nome_arquivo_pdf_s", "")
            score = doc.get("score", 0)
            
            results.append({
                "title": title,
                "url": f"{PDF_BASE_URL}{pdf_file_name}" if pdf_file_name else None,
                "score": score
            })
            
        return build_response(
            200,
            {
                "numFound": num_found,
                "results": results,
            },
        )
        
    except Exception as e:
        print(f"Error: {e}")
        return build_response(500, {"error": str(e)})
