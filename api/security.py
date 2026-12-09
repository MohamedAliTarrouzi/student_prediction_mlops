import logging
import secrets
import math

from collections import deque
from threading import Lock
from time import monotonic

from fastapi import HTTPException, Request, Security
from fastapi.security import APIKeyHeader


logger = logging.getLogger("student_api")

api_key_header = APIKeyHeader(
    name="X-API-Key",
    auto_error=False
)

class RateLimiter:

    def __init__(self, limit: int):

        self.limit = limit
        self.window = 60.0
        self.requests = deque()
        self.lock = Lock()
        
    def check(self) -> int | None:

        with self.lock:

            now = monotonic()

            while (
                self.requests
                and self.requests[0] <= now - self.window
            ):

                self.requests.popleft()

            if len(self.requests) >= self.limit:

                retry_after = (
                    self.requests[0]
                    + self.window
                    - now
                )

                return max(1, math.ceil(retry_after))

            self.requests.append(now)

            return None
        
def require_api_key(
    request: Request,
    api_key: str | None = Security(api_key_header)
) -> None:

    settings = request.app.state.settings

    if api_key is None or not secrets.compare_digest(
        api_key.encode("utf-8"),
        settings.api_key.encode("utf-8")
    ):

        logger.warning("API authentication rejected")

        raise HTTPException(
            status_code=401,
            detail="Invalid or missing API key.",
            headers={"WWW-Authenticate": "APIKey"}
        )

    retry_after = (
        request.app.state.rate_limiter.check()
    )

    if retry_after is not None:

        logger.warning("API rate limit exceeded")

        raise HTTPException(
            status_code=429,
            detail="Rate limit exceeded.",
            headers={
                "Retry-After": str(retry_after)
            }
        )
        
        