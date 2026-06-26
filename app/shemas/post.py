# app/schemas/post.py
from pydantic import BaseModel, Field
from typing import List

# Structure du JSON reçu depuis l'extension Chrome (Input)
class PostCheckRequest(BaseModel):
    post_content: str = Field(..., description="Le texte brut de la publication à analyser")

# Structure d'une source web retournée par Tavily
class SourceDetail(BaseModel):
    title: str
    url: str

# Structure de la réponse finale renvoyée par le Backend (Output)
class FactCheckResponse(BaseModel):
    claim_extracted: str = Field(..., description="L'allégation principale extraite par l'IA")
    verdict: str = Field(..., description="Le jugement : 'صحيح', 'مضلل' ou 'مشكوك فيه'")
    trust_score: int = Field(..., description="Le score de confiance en pourcentage (0 à 100)")
    summary: str = Field(..., description="L'explication détaillée générée par l'IA")
    sources: List[SourceDetail] = Field(default=[], description="Liste des liens web officiels consultés")