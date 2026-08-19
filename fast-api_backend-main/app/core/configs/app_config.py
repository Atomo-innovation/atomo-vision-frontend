from app.core.configs.base_config import BaseConfig


class AppConfig(BaseConfig):
    """Global application configuration."""

    PROJECT_NAME: str = "FastAPI Modular Monolith"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    POSTGRES_SERVER: str = "192.168.1.21"
    POSTGRES_PORT: int = 5432
    POSTGRES_USER: str = "neha"
    POSTGRES_PASSWORD: str = "1234"
    POSTGRES_DB: str = "atomo_db"

    DATABASE_URL: str = "postgresql+psycopg://neha:1234@192.168.1.21:5432/atomo_db"


app_config = AppConfig()
