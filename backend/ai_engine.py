"""
Gemma 4 31B (free) integration via OpenRouter (OpenAI-compatible API).
Uses two-call pattern: extraction then fraud reasoning.
"""

import json
import os
import base64
import re
import time
from typing import Optional
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()

# OpenRouter model — change via OPENROUTER_MODEL env var
DEFAULT_MODEL = "google/gemma-4-31b-it:free"

EXTRACTION_SCHEMA = {
    "vendor_name": "string",
    "vendor_id": "string or null",
    "invoice_number": "string",
    "invoice_date": "YYYY-MM-DD string",
    "due_date": "YYYY-MM-DD string or null",
    "line_items": [{"description": "string", "qty": "number", "unit_price": "number", "amount": "number"}],
    "subtotal": "number",
    "tax": "number",
    "total_amount": "number",
    "currency": "3-letter code, default USD",
    "po_number": "string or null"
}

EXTRACTION_SYSTEM = (
    "You are an invoice data extraction specialist. "
    "Extract all fields from this invoice document and return ONLY valid JSON matching this schema exactly. "
    "Do not include any explanation or markdown — just the raw JSON object.\nSchema:\n"
    + json.dumps(EXTRACTION_SCHEMA, indent=2)
)

FRAUD_SYSTEM = (
    "You are an expert Accounts Payable fraud analyst with 15 years of experience. "
    "Given invoice data, matched PO data, vendor status, and rule-based check results, "
    "reason step-by-step about fraud risk. "
    "Return ONLY a valid JSON object with these exact fields:\n"
    '{\n'
    '  "risk_score": <integer 0-100>,\n'
    '  "risk_level": <"LOW"|"MEDIUM"|"HIGH"|"CRITICAL">,\n'
    '  "reasoning_steps": [<array of concise reasoning strings>],\n'
    '  "recommendation": <"APPROVE"|"REVIEW"|"REJECT">,\n'
    '  "anomalies": [<array of specific anomaly description strings>],\n'
    '  "confidence": <integer 0-100>\n'
    "}\n"
    "Do not include markdown or explanation — just the raw JSON object."
)


def _get_client() -> Optional[OpenAI]:
    api_key = os.getenv("OPENROUTER_API_KEY")
    if not api_key:
        return None
    return OpenAI(
        api_key=api_key,
        base_url="https://openrouter.ai/api/v1",
        default_headers={
            "HTTP-Referer": os.getenv("OPENROUTER_SITE_URL", "http://localhost:5173"),
            "X-Title": os.getenv("OPENROUTER_APP_NAME", "InvoiceGuard"),
        },
    )


def _model() -> str:
    return os.getenv("OPENROUTER_MODEL", DEFAULT_MODEL)


def _parse_json_response(text: str) -> dict:
    """Safely extract JSON from model response."""
    text = text.strip()
    # Remove markdown code fences if present
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\n?", "", text)
        text = re.sub(r"\n?```$", "", text)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        match = re.search(r"\{[\s\S]*\}", text)
        if match:
            return json.loads(match.group())
        raise ValueError(f"Could not parse JSON from response: {text[:200]}")


def extract_invoice_data(file_bytes: bytes, filename: str, mime_type: str) -> dict:
    """
    Call 1: Extract structured invoice data from PDF/image via OpenRouter vision.
    Returns extracted fields dict. Raises on failure.
    """
    client = _get_client()
    if not client:
        raise ValueError("OPENROUTER_API_KEY not set")

    b64 = base64.standard_b64encode(file_bytes).decode("utf-8")
    data_url = f"data:{mime_type};base64,{b64}"

    # OpenRouter uses OpenAI vision format (image_url blocks)
    # PDFs are sent as data URLs — model support varies by provider
    content: list = [
        {
            "type": "image_url",
            "image_url": {"url": data_url},
        },
        {
            "type": "text",
            "text": "Extract all invoice fields from this document and return the JSON.",
        },
    ]

    response = client.chat.completions.create(
        model=_model(),
        max_tokens=2048,
        messages=[
            {"role": "system", "content": EXTRACTION_SYSTEM},
            {"role": "user", "content": content},
        ],
    )

    raw_text = response.choices[0].message.content or ""
    return _parse_json_response(raw_text)


def analyze_fraud_risk(
    invoice_data: dict,
    po_data: Optional[dict],
    vendor_data: Optional[dict],
    rule_flags: list,
) -> dict:
    """
    Call 2: Claude fraud reasoning via OpenRouter given extracted data + context.
    Returns risk assessment dict.
    """
    client = _get_client()
    if not client:
        return _fallback_risk_assessment(rule_flags)

    user_content = (
        f"Invoice Data:\n{json.dumps(invoice_data, indent=2)}\n\n"
        f"Matched Purchase Order:\n{json.dumps(po_data or 'NO MATCHING PO FOUND', indent=2)}\n\n"
        f"Vendor Record:\n{json.dumps(vendor_data or 'VENDOR NOT IN APPROVED LIST', indent=2)}\n\n"
        f"Rule-Based Flags Triggered:\n"
        f"{json.dumps(rule_flags if rule_flags else ['No rule flags — invoice appears clean'], indent=2)}\n\n"
        "Analyze the fraud risk and return your assessment as JSON."
    )

    try:
        response = client.chat.completions.create(
            model=_model(),
            max_tokens=2048,
            messages=[
                {"role": "system", "content": FRAUD_SYSTEM},
                {"role": "user", "content": user_content},
            ],
        )
        raw_text = response.choices[0].message.content or ""
        return _parse_json_response(raw_text)
    except Exception as e:
        result = _fallback_risk_assessment(rule_flags)
        result["ai_error"] = str(e)
        return result


def _fallback_risk_assessment(rule_flags: list) -> dict:
    """Rule-based fallback when AI is unavailable."""
    score = min(len(rule_flags) * 20, 95)
    if score < 25:
        level, rec = "LOW", "APPROVE"
    elif score < 60:
        level, rec = "MEDIUM", "REVIEW"
    elif score < 80:
        level, rec = "HIGH", "REJECT"
    else:
        level, rec = "CRITICAL", "REJECT"

    steps = ["AI analysis unavailable — using rule-based assessment only."]
    if rule_flags:
        steps.append(f"Found {len(rule_flags)} rule violations: {', '.join(rule_flags)}")
        steps.append("Risk score computed at 20 points per rule violation (capped at 95).")
    else:
        steps.append("No rule violations detected. Invoice appears clean.")

    return {
        "risk_score": score,
        "risk_level": level,
        "reasoning_steps": steps,
        "recommendation": rec,
        "anomalies": rule_flags,
        "confidence": 60,
        "fallback_mode": True,
    }
