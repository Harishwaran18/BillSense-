import hashlib
import math
import re

import httpx

from app.config import settings

TOKEN_RE = re.compile(r"[a-z0-9]+")


def tokenize(text: str) -> list[str]:
    return TOKEN_RE.findall(text.lower())


def hash_embed(text: str, dimensions: int | None = None) -> list[float]:
    """Deterministic hashing-trick embedding so semantic search works without an API key."""
    dim = dimensions or settings.embedding_dimensions
    vector = [0.0] * dim
    tokens = tokenize(text)
    for position, token in enumerate(tokens):
        digest = hashlib.blake2b(token.encode(), digest_size=8).digest()
        index = int.from_bytes(digest[:4], "big") % dim
        sign = 1.0 if digest[4] % 2 == 0 else -1.0
        weight = 1.0 + (position % 3) * 0.15
        vector[index] += sign * weight
    norm = math.sqrt(sum(value * value for value in vector))
    if norm:
        vector = [round(value / norm, 6) for value in vector]
    return vector


def _openai_embed(texts: list[str]) -> list[list[float]]:
    response = httpx.post(
        f"{settings.llm_base_url.rstrip('/')}/embeddings",
        headers={"Authorization": f"Bearer {settings.llm_api_key}"},
        json={"model": settings.embedding_model, "input": texts},
        timeout=settings.llm_timeout_seconds,
    )
    response.raise_for_status()
    data = response.json()["data"]
    return [item["embedding"] for item in sorted(data, key=lambda item: item["index"])]


def embed_texts(texts: list[str]) -> list[list[float]]:
    if settings.embedding_provider == "openai" and settings.llm_api_key:
        try:
            return _openai_embed(texts)
        except Exception:
            pass
    return [hash_embed(text) for text in texts]


def cosine(left: list[float], right: list[float]) -> float:
    if not left or not right or len(left) != len(right):
        return 0.0
    dot = sum(a * b for a, b in zip(left, right, strict=False))
    left_norm = math.sqrt(sum(value * value for value in left))
    right_norm = math.sqrt(sum(value * value for value in right))
    if not left_norm or not right_norm:
        return 0.0
    return dot / (left_norm * right_norm)
