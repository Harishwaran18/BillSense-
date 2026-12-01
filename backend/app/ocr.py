import io
import logging
from pathlib import Path

from app.config import settings

logger = logging.getLogger("billsense.ocr")


class UnsupportedDocument(ValueError):
    pass


def _pdf_text(data: bytes) -> str:
    from pypdf import PdfReader

    reader = PdfReader(io.BytesIO(data))
    pages = [page.extract_text() or "" for page in reader.pages]
    return "\n".join(pages).strip()


def _plain_text(data: bytes) -> str:
    for encoding in ("utf-8", "latin-1"):
        try:
            return data.decode(encoding).strip()
        except UnicodeDecodeError:
            continue
    return ""


def _textract_text(data: bytes) -> str:
    try:
        import boto3
    except ImportError as exc:  # pragma: no cover - optional dependency
        raise UnsupportedDocument("boto3 is required for Textract OCR") from exc
    client = boto3.client("textract", region_name=settings.storage_region)
    response = client.detect_document_text(Document={"Bytes": data})
    lines = [
        block["Text"] for block in response.get("Blocks", []) if block.get("BlockType") == "LINE"
    ]
    return "\n".join(lines).strip()


def extract_text(data: bytes, content_type: str = "", filename: str = "") -> tuple[str, str]:
    """Return (text, engine). Raises UnsupportedDocument when nothing can be read."""
    suffix = Path(filename).suffix.lower()
    text = ""
    engine = ""

    if content_type == "application/pdf" or suffix == ".pdf" or data[:4] == b"%PDF":
        try:
            text = _pdf_text(data)
            engine = "pypdf"
        except Exception as exc:
            logger.info("PDF text layer unavailable: %s", exc)
    elif content_type.startswith("text/") or suffix in {".txt", ".text", ".md"}:
        text = _plain_text(data)
        engine = "plain-text"
    else:
        raise UnsupportedDocument("Only PDF, TXT, and photographed documents are supported")

    if not text and settings.ocr_provider == "textract":
        text = _textract_text(data)
        engine = "aws-textract"

    if not text:
        raise UnsupportedDocument(
            "No readable text found. Upload a text-based PDF or configure a cloud OCR provider."
        )
    return text, engine
