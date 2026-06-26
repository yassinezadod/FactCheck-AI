# app/services/groq_service.py
from groq import Groq
from app.core.config import settings

class GroqService:
    def __init__(self):
        self.client = Groq(api_key=settings.GROQ_API_KEY)
        self.model = settings.GROQ_MODEL

    def extract_claim(self, post_content: str) -> str:
        """
        Analyse la publication réseau social et extrait l'affirmation principale 
        sous forme de phrase clé concise, prête pour les moteurs de recherche.
        """
        prompt = f"""
        Extract the core factual claim or news item from this social media post to be used as a search engine query.
        Remove all emojis, emotional words, clickbait phrases, and exclamations (e.g., 'Shocking!', 'Urgent!', 'Share heavily').
        The output must be in Arabic (or the language of the news), short, direct, and contained in a single line without any introductory text, explanation, or quotes.

        Post Content:
        {post_content}
        """
        
        try:
            completion = self.client.chat.completions.create(
                model=self.model,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.1  # Température basse pour une extraction stricte et factuelle
            )
            return completion.choices[0].message.content.strip()
        except Exception as e:
            print(f"Erreur Groq (Extraction d'allégation) : {str(e)}")
            return post_content  # Stratégie de repli : retourne le texte original en cas d'échec

    def verify_authenticity(self, post_content: str, claim: str, web_context: list) -> dict:
        """
        Processus RAG : Compare la publication avec le contexte du web pour générer le verdict, 
        le score de confiance et le résumé justificatif en arabe.
        """
        # Formatage du contexte récupéré de Tavily pour le modèle de langage
        context_str = ""
        for idx, src in enumerate(web_context, 1):
            context_str += f"Source {idx}: {src['title']}\nContent: {src['content']}\n\n"

        prompt = f"""
        Tu es un expert professionnel en vérification des faits (Fact-checker). Analyse la publication suivante et compare-la méticuleusement avec le contexte réel récupéré sur Internet, puis rédige un rapport précis en arabe.

        Publication originale à vérifier : {post_content}
        Allégation extraite : {claim}
        
        Contexte réel et fiable d'Internet :
        {context_str}

        Tu dois obligatoirement formater ta réponse exactement comme suit, sans aucune introduction ni conclusion, respecte strictement les balises :
        VERDICT: [Choisis un seul mot parmi ces trois : صحيح / مضلل / مشكوك فيه]
        SCORE: [Attribue un score de confiance de 0 à 100, basé uniquement sur des chiffres, ex: 85]
        SUMMARY: [Explique ici brièvement en 2 ou 3 lignes en arabe pourquoi ce jugement et ce score ont été choisis, en te basant sur les preuves fournies]
        """

        try:
            completion = self.client.chat.completions.create(
                model=self.model,
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2
            )
            response_text = completion.choices[0].message.content
            return self._parse_ai_response(response_text)
        except Exception as e:
            print(f"Erreur Groq (Vérification) : {str(e)}")
            return {
                "verdict": "مشكوك فيه",
                "trust_score": 50,
                "summary": f"Le système n'a pas pu terminer l'analyse en raison d'une erreur technique : {str(e)}"
            }

    def _parse_ai_response(self, ai_output: str) -> dict:
        """
        Méthode interne pour découper la réponse textuelle de Llama 3 et la transformer en dictionnaire propre.
        """
        verdict = "مشكوك فيه"
        trust_score = 50
        summary = ai_output

        for line in ai_output.split('\n'):
            line = line.strip()
            if line.startswith("VERDICT:"):
                verdict = line.replace("VERDICT:", "").strip()
            elif line.startswith("SCORE:"):
                score_str = "".join(filter(str.isdigit, line))
                trust_score = int(score_str) if score_str else 50
            elif line.startswith("SUMMARY:"):
                summary = line.replace("SUMMARY:", "").strip()

        return {
            "verdict": verdict,
            "trust_score": trust_score,
            "summary": summary
        }

# Instance unique (Singleton) prête à l'emploi
groq_service = GroqService()