from collections import defaultdict, deque
from math import ceil
from threading import Lock
from time import monotonic


class InMemoryRateLimiter:
    def __init__(self) -> None:
        self._requests: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()
        self._checks = 0

    def check(
        self,
        key: str,
        *,
        limit: int,
        window_seconds: int,
    ) -> int | None:
        now = monotonic()
        cutoff = now - window_seconds

        with self._lock:
            self._checks += 1
            if self._checks % 256 == 0:
                for client_key, history in list(self._requests.items()):
                    while history and history[0] <= cutoff:
                        history.popleft()
                    if not history:
                        del self._requests[client_key]

            timestamps = self._requests[key]
            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()

            if len(timestamps) >= limit:
                return max(1, ceil(window_seconds - (now - timestamps[0])))

            timestamps.append(now)
            return None

    def clear(self) -> None:
        with self._lock:
            self._requests.clear()
            self._checks = 0


registration_rate_limiter = InMemoryRateLimiter()
