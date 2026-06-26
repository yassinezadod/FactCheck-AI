# app/api/v1/check.py
from fastapi import APIRouter, HTTPException
from app.shemas.post import PostCheckRequest, FactCheckResponse
from app.services.groq_service import groq_service
from app.services.tavily_service import tavily_service

router = APIRouter(prefix="/v1", tags=["Fact-Checking"])

@router.post("/check", response_model=FactCheckResponse)
async def check_publication_authenticity(request: PostCheckRequest):
    content = request.post_content.strip()
    if not content:
        raise HTTPException(status_code=400, detail="Le contenu de la publication est vide.")

    # Étape 1 : Extraction de l'allégation clé avec Groq (Llama 3)
    claim_extracted = groq_service.extract_claim(content)
    
    # Étape 2 : Recherche de contexte en temps réel sur le Web avec Tavily
    web_context = tavily_service.search_claims(claim_extracted, max_results=3)
    
    if not web_context:
        # Si Tavily ne trouve rien, on passe quand même à l'analyse avec un contexte vide
        web_context = []

    # Étape 3 : Analyse critique RAG et évaluation de la fiabilité avec Groq
    analysis_result = groq_service.verify_authenticity(content, claim_extracted, web_context)
    
    # Étape 4 : Formatage et retour de la réponse structurée
    # On extrait les sources pour correspondre exactement au schéma Pydantic SourceDetail
    formatted_sources = [{"title": src["title"], "url": src["url"]} for src in web_context]

    return FactCheckResponse(
        claim_extracted=claim_extracted,
        verdict=analysis_result["verdict"],
        trust_score=analysis_result["trust_score"],
        summary=analysis_result["summary"],
        sources=formatted_sources
    )