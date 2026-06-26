# app/services/tavily_service.py
import requests
from app.core.config import settings

class TavilyService:
    def __init__(self):
        self.api_key = settings.TAVILY_API_KEY
        self.url = "https://api.tavily.com/search"

    def search_claims(self, query: str, max_results: int = 3) -> list:
        """
        Recherche des preuves et du contexte sur le web pour une allégation donnée.
        Retourne une liste de dictionnaires contenant le titre, l'URL et le contenu brut.
        """
        payload = {
            "api_key": self.api_key,
            "query": query,
            "search_depth": "advanced",  # Mode avancé optimisé pour les agents IA
            "include_answer": False,
            "max_results": max_results
        }
        
        try:
            response = requests.post(self.url, json=payload, timeout=10)
            response.raise_for_status()
            results = response.json().get("results", [])
            
            formatted_sources = []
            for item in results:
                formatted_sources.append({
                    "title": item.get("title", "Sans titre"),
                    "url": item.get("url", ""),
                    "content": item.get("content", "")  # Utile pour alimenter le contexte de Llama 3
                })
            return formatted_sources
            
        except Exception as e:
            print(f"Erreur lors de la recherche Tavily : {str(e)}")
            return []

# Instance unique (Singleton) prête à l'emploi
tavily_service = TavilyService()