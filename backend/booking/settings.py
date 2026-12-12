from dataclasses import dataclass
import os


@dataclass(frozen=True)
class Settings:
    mongo_uri: str
    database_name: str
    jwt_secret: str
    admin_email: str | None = None
    admin_password: str | None = None

    @classmethod
    def from_env(cls):
        return cls(
            mongo_uri=os.getenv("MONGODB_URI", "mongodb://127.0.0.1:27017"),
            database_name=os.getenv("MONGODB_DATABASE", "ticket_booking"),
            jwt_secret=os.environ["JWT_SECRET"],
            admin_email=os.getenv("ADMIN_EMAIL"),
            admin_password=os.getenv("ADMIN_PASSWORD"),
        )

    def __post_init__(self):
        if len(self.jwt_secret.encode()) < 32:
            raise ValueError("JWT_SECRET must be at least 32 bytes.")
        if bool(self.admin_email) != bool(self.admin_password):
            raise ValueError("Set both ADMIN_EMAIL and ADMIN_PASSWORD to bootstrap an administrator.")
