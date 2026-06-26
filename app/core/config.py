# app/core/config.py
import os
from dotenv import load_dotenv
from pydantic_settings import BaseSettings
from pydantic import Field

# Charger explicitement le fichier .env à la racine du projet
load_dotenv()

class Settings(BaseSettings):
    # Pydantic va lire ces variables directement depuis les variables d'environnement système chargées par dotenv
    GROQ_API_KEY: str = Field(default_factory=lambda: os.getenv("GROQ_API_KEY"))
    TAVILY_API_KEY: str = Field(default_factory=lambda: os.getenv("TAVILY_API_KEY"))
    
    GROQ_MODEL: str = "llama-3.3-70b-versatile"

# Instance globale des configurations
settings = Settings()