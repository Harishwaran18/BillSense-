import hashlib
import hmac
import time
from dataclasses import dataclass
from pathlib import Path

from app.config import settings


class StorageError(RuntimeError):
    pass


@dataclass
class StoredObject:
    key: str
    size: int


class LocalStorage:
    """Filesystem storage with HMAC-signed, expiring download URLs."""

    def __init__(self, root: Path) -> None:
        self.root = root
        self.root.mkdir(parents=True, exist_ok=True)

    def _path(self, key: str) -> Path:
        candidate = (self.root / key).resolve()
        if self.root.resolve() not in candidate.parents and candidate != self.root.resolve():
            raise StorageError("invalid storage key")
        return candidate

    def save(self, key: str, data: bytes) -> StoredObject:
        path = self._path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return StoredObject(key=key, size=len(data))

    def read(self, key: str) -> bytes:
        path = self._path(key)
        if not path.exists():
            raise StorageError(f"object not found: {key}")
        return path.read_bytes()

    def delete(self, key: str) -> None:
        try:
            self._path(key).unlink()
        except FileNotFoundError:
            pass

    def signed_url(self, key: str, ttl_seconds: int | None = None) -> str:
        expires = int(time.time()) + (ttl_seconds or settings.signed_url_ttl_seconds)
        signature = sign_key(key, expires)
        base = settings.api_public_url.rstrip("/")
        return f"{base}/api/v1/files/{key}?expires={expires}&signature={signature}"


class S3Storage:
    def __init__(self) -> None:
        try:
            import boto3
        except ImportError as exc:  # pragma: no cover - optional dependency
            raise StorageError("boto3 is required when STORAGE_BACKEND=s3") from exc
        self.client = boto3.client(
            "s3",
            region_name=settings.storage_region,
            endpoint_url=settings.storage_endpoint_url,
        )

    def save(self, key: str, data: bytes) -> StoredObject:
        self.client.put_object(
            Bucket=settings.storage_bucket,
            Key=key,
            Body=data,
            ServerSideEncryption="AES256",
        )
        return StoredObject(key=key, size=len(data))

    def read(self, key: str) -> bytes:
        try:
            response = self.client.get_object(Bucket=settings.storage_bucket, Key=key)
        except Exception as exc:  # pragma: no cover - network path
            raise StorageError(str(exc)) from exc
        return response["Body"].read()

    def delete(self, key: str) -> None:
        self.client.delete_object(Bucket=settings.storage_bucket, Key=key)

    def signed_url(self, key: str, ttl_seconds: int | None = None) -> str:
        return self.client.generate_presigned_url(
            "get_object",
            Params={"Bucket": settings.storage_bucket, "Key": key},
            ExpiresIn=ttl_seconds or settings.signed_url_ttl_seconds,
        )


def sign_key(key: str, expires: int) -> str:
    message = f"{key}:{expires}".encode()
    return hmac.new(settings.jwt_secret.encode(), message, hashlib.sha256).hexdigest()


def verify_key_signature(key: str, expires: int, signature: str) -> bool:
    if expires < int(time.time()):
        return False
    return hmac.compare_digest(sign_key(key, expires), signature)


def _build_storage():
    if settings.storage_backend == "s3":
        return S3Storage()
    return LocalStorage(settings.local_storage_dir)


storage = _build_storage()
