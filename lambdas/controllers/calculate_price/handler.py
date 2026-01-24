import os
import json
import urllib.request
from typing import Dict, Optional
import boto3

# import tiktoken
# from transformers import AutoTokenizer
from response import build_response

dynamodb = boto3.resource("dynamodb")
PROCESS_TABLE_TMP_NAME = os.environ["PROCESS_TABLE_TMP_NAME"]
process_table = dynamodb.Table(PROCESS_TABLE_TMP_NAME)
OPENROUTER_API_URL = "https://openrouter.ai/api/v1/models"

# TODO: Move to environment variables or database table
ENABLED_MODELS = [
    "openai/gpt-4o",
    "openai/gpt-4o-mini",
    "anthropic/claude-3.5-sonnet",
    "meta-llama/llama-3.1-70b-instruct",
    "deepseek/deepseek-chat",
    "deepseek/deepseek-r1-0528:free",
    "google/gemini-2.5-pro",
    "qwen/qwen3-235b-a22b-2507",
    "qwen/qwen3-30b-a3b-thinking-2507"
]


def handler(event, context):
    print("Event received:", json.dumps(event))
    
    # Extract preProcessId from query string or path parameters
    params = event.get("queryStringParameters") or {}
    pre_process_id = params.get("preProcessId")
    
    if not pre_process_id:
        # Try path parameters if configured
        path_params = event.get("pathParameters") or {}
        pre_process_id = path_params.get("preProcessId")
        
    if not pre_process_id:
         return build_response(400, {"error": "Missing preProcessId parameter"})
    
    try:
        # 1. Fetch totalPdfSize from DynamoDB
        resp = process_table.get_item(Key={'preProcessId': pre_process_id})
        item = resp.get('Item')
        
        if not item:
            return build_response(404, {"error": f"Process {pre_process_id} not found"})
            
        # DynamoDB stores numbers as Decimal, convert to int/float
        total_pdf_size = int(item.get("totalPdfSize", 0))
        
        print(f"Calculating prices for preProcessId={pre_process_id} totalPdfSize={total_pdf_size}")
        
        # 2. Fetch all models from OpenRouter
        models_map = fetch_openrouter_models()
        
        results = []
        
        # 3. Calculate price for each model
        for model_id, model_data in models_map.items():
            if model_id not in ENABLED_MODELS:
                continue

            # Estimate cost
            cost_est = estimate_model_cost(
                model_id=model_id,
                models_cache=models_map, # Pass the map to avoid re-fetching
                pdf_bytes_len=total_pdf_size,
                expected_completion_tokens=2000 # Estimate for JSON output
            )
            
            results.append({
                "modelId": model_id,
                "modelName": model_data.get("name", model_id),
                "contextLength": model_data.get("context_length"),
                "estimatedPriceUsd": cost_est["total_cost_usd"],
                "description": model_data.get("description")
            })
            
        # Sort by price ascending
        results.sort(key=lambda x: x["estimatedPriceUsd"])
        
        return build_response(200, {
            "preProcessId": pre_process_id,
            "totalPdfSize": total_pdf_size,
            "modelsCount": len(results),
            "prices": results
        })
        
    except Exception as e:
        print(f"Error in calculate_price controller: {e}")
        return build_response(500, {"error": str(e)})


# ========================================================= 
# HELPERS: OpenRouter Pricing & Token Estimation
# ========================================================= 

def fetch_openrouter_models() -> Dict[str, dict]: 
    print(f"Fetching OpenRouter models from {OPENROUTER_API_URL}")
    req = urllib.request.Request(OPENROUTER_API_URL)
    try:
        with urllib.request.urlopen(req, timeout=30) as response:
            if response.status != 200:
                raise Exception(f"Failed to fetch models: status {response.status}")
            data = json.loads(response.read().decode('utf-8'))["data"]
    except Exception as e:
        print(f"Error fetching OpenRouter models: {e}")
        raise

    models: Dict[str, dict] = {} 

    for m in data: 
        pricing = m.get("pricing") or {} 
        models[m["id"]] = { 
            "id": m["id"], 
            "name": m.get("name"),
            "description": m.get("description"),
            "context_length": m.get("context_length"), 
            "prompt_price": float(pricing.get("prompt", 0.0)),        # USD / token 
            "completion_price": float(pricing.get("completion", 0.0)),# USD / token 
            "tokenizer": infer_tokenizer(m["id"]), 
            "safety_margin": infer_margin(m["id"]), 
        } 

    return models 


def infer_tokenizer(model_id: str) -> str: 
    if model_id.startswith("openai/"): 
        return "tiktoken" 
    if model_id.startswith("anthropic/"): 
        return "anthropic" 
    if model_id.startswith("qwen/"): 
        return "qwen" 
    if model_id.startswith("google/"): 
        return "approx" 
    if model_id.startswith("deepseek/"):
        return "deepseek"
    if "llama" in model_id or "mistral" in model_id: 
        return "sentencepiece" 
    return "approx" 


def infer_margin(model_id: str) -> float: 
    # Google models have shown variance in token counts, a 15% margin is safer.
    if model_id.startswith("google/"): 
        return 1.15 
    # OpenAI and Qwen are generally predictable; 10% is a standard margin.
    if model_id.startswith("openai/") or model_id.startswith("qwen/"): 
        return 1.10 
    # Default to a smaller 5% margin for other models.
    return 1.05 


# # Cache for tokenizers (re-instantiated per container reuse if module level)
# _TIKTOKEN_CACHE: Dict[str, object] = {} 
# _QWEN_CACHE: Dict[str, object] = {} 


# def count_text_tokens(text: str, model_id: str, models_cache: Optional[Dict] = None) -> int: 
#     if not text: 
#         return 0 

#     if models_cache:
#         models = models_cache
#     else:
#         models = fetch_openrouter_models()
        
#     model = models.get(model_id) 
#     if not model: 
#         return int(len(text) / 4) 

#     tk = model["tokenizer"] 

#     # OpenAI (accurate) 
#     if tk == "tiktoken" and tiktoken: 
#         enc = _TIKTOKEN_CACHE.get(model_id) 
#         if not enc: 
#             enc = tiktoken.encoding_for_model(model_id.split("/", 1)[1]) 
#             _TIKTOKEN_CACHE[model_id] = enc 
#         return len(enc.encode(text)) 

#     # Qwen (accurate) 
#     if tk == "qwen" and AutoTokenizer: 
#         tok = _QWEN_CACHE.get(model_id) 
#         if not tok: 
#             # Map OpenRouter slug -> HF repo 
#             hf_repo = model_id.replace("qwen/", "Qwen/") 
#             tok = AutoTokenizer.from_pretrained(hf_repo, trust_remote_code=True) 
#             _QWEN_CACHE[model_id] = tok 
#         return len(tok.encode(text)) 

#     # Fallback approximation 
#     return int(len(text) / 4) 


def estimate_pdf_tokens(pdf_bytes_len: int) -> int: 
    """ 
    Heuristic: 
    - 1 token ≈ 4 bytes of extracted text 
    - conservative multiplier 
    """ 
    if not pdf_bytes_len: 
        return 0 
    return int(pdf_bytes_len * 0.25) 


def estimate_model_cost( 
    *, 
    model_id: str, 
    models_cache: Optional[Dict] = None,
    # system_text: str = "", 
    # user_text: str = "", 
    # json_schema: Optional[dict] = None, 
    pdf_bytes_len: int = 0, 
    expected_completion_tokens: int = 1200, 
) -> Dict[str, float]: 
    """ 
    Returns per-row estimated tokens and USD cost. 
    NOTE: Currently only estimates based on PDF size (input) + expected completion (output).
    Text prompts are ignored for estimation.
    """ 

    if models_cache:
        models = models_cache
    else:
        models = fetch_openrouter_models()
        
    if model_id not in models: 
        # Fallback if model not found
        model = {
            "prompt_price": 0.000001, # generic low cost
            "completion_price": 0.000002,
            "safety_margin": 1.1
        }
    else:
        model = models[model_id] 

    prompt_tokens = 0 
    
    # Text prompt estimation disabled "for now"
    # prompt_tokens += count_text_tokens(system_text, model_id, models_cache) 
    # prompt_tokens += count_text_tokens(user_text, model_id, models_cache) 
    # if json_schema: 
    #     prompt_tokens += count_text_tokens( 
    #         json.dumps(json_schema, ensure_ascii=False), 
    #         model_id,
    #         models_cache
    #     ) 

    if pdf_bytes_len > 0: 
        prompt_tokens += estimate_pdf_tokens(pdf_bytes_len) 

    # Apply safety margin 
    prompt_tokens = int(prompt_tokens * model.get("safety_margin", 1.05)) 

    input_cost = prompt_tokens * model["prompt_price"] 
    output_cost = expected_completion_tokens * model["completion_price"] 

    return { 
        "model": model_id, 
        "prompt_tokens_est": prompt_tokens, 
        "completion_tokens_est": expected_completion_tokens, 
        "input_cost_usd": round(input_cost, 6), 
        "output_cost_usd": round(output_cost, 6), 
        "total_cost_usd": round(input_cost + output_cost, 6), 
    } 
