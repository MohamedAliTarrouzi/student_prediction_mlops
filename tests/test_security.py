from api.security import RateLimiter


def test_sliding_window_rate_limit(monkeypatch):

    now = [100.0]

    monkeypatch.setattr(
        "api.security.monotonic",
        lambda: now[0]
    )

    limiter = RateLimiter(limit=2)

    assert limiter.check() is None
    assert limiter.check() is None

    assert limiter.check() == 60

    now[0] += 30

    assert limiter.check() == 30

    now[0] += 30

    assert limiter.check() is None