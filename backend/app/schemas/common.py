from urllib.parse import urlsplit


def to_camel(string: str) -> str:
    first, *rest = string.split("_")
    return first + "".join(word.capitalize() for word in rest)


def validate_https_url(value: str | None) -> str | None:
    if value is None:
        return None

    try:
        parsed = urlsplit(value)
        valid = (
            parsed.scheme == "https"
            and bool(parsed.hostname)
            and parsed.username is None
            and parsed.password is None
            and parsed.port != 0
        )
    except ValueError:
        valid = False

    if not valid:
        raise ValueError("Media URLs must be valid HTTPS URLs")

    return value
