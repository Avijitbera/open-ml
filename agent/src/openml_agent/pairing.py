"""In-memory pairing code verification and bearer session token management."""

import secrets


class PairingManager:
    """Manages one-time pairing code verification and active session tokens."""

    def __init__(self, pairing_code: str) -> None:
        self._pairing_code = pairing_code
        self._tokens: set[str] = set()

    @property
    def pairing_code(self) -> str:
        return self._pairing_code

    def set_pairing_code(self, code: str) -> None:
        self._pairing_code = code

    def pair(self, code: str) -> str | None:
        """Validate pairing code and issue a random session token."""
        if not secrets.compare_digest(code.strip(), self._pairing_code):
            return None
        token = secrets.token_urlsafe(32)
        self._tokens.add(token)
        return token

    def is_valid_token(self, token: str | None) -> bool:
        if not token:
            return False
        return any(secrets.compare_digest(token, active) for active in self._tokens)

    def revoke(self, token: str) -> None:
        self._tokens.discard(token)
