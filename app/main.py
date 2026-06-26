# app/main.py
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1.check import router as api_router

# 1. Initialisation de l'application FastAPI avec métadonnées
app = FastAPI(
    title="FactCheck AI Core Backend",
    description="API de vérification des faits en temps réel utilisant FastAPI, Groq (Llama 3) et Tavily AI.",
    version="1.0.0"
)

# 2. Configuration du Middleware CORS (Cross-Origin Resource Sharing)
# Permet à ton extension Chrome ou à toute interface Frontend locale de consommer l'API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # En production, tu pourras restreindre à l'ID exact de ton extension Chrome
    allow_credentials=True,
    allow_methods=["*"],  # Autorise toutes les méthodes (POST, GET, etc.)
    allow_headers=["*"],  # Autorise tous les headers de requête
)

# 3. Inclusion de notre routeur sous le préfixe global '/api'
app.include_router(api_router, prefix="/api")

# 4. Route de base pour vérifier rapidement que le serveur tourne bien
@app.get("/", tags=["Health Check"])
async def root():
    return {
        "status": "online",
        "message": "FactCheck AI API is running perfectly."
    }