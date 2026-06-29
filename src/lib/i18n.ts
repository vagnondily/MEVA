import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";

const resources = {
  en: {
    translation: {
      brand: { tagline: "Your M&E copilot for project monitoring & evaluation" },
      nav: { signIn: "Sign in", signOut: "Sign out", getStarted: "Get started", dashboard: "Open app", knowledge: "Knowledge base" },
      landing: {
        hero1: "Turn raw project data into",
        hero2: "M&E decisions",
        sub: "MEVA AI imports your CSV, Excel, JSON or SPSS files and gives you an AI copilot that explains trends, flags issues and writes report-ready insights — built for NGOs, UN agencies and ministries.",
        cta: "Start free",
        ctaDemo: "Try with demo data",
        f1Title: "Plug-and-play upload",
        f1Body: "CSV, Excel, JSON. Auto profiling: missing values, duplicates, distributions.",
        f2Title: "AI Insights",
        f2Body: "Conversational copilot trained on your dataset schema, sample and statistics.",
        f3Title: "M&E ready",
        f3Body: "Designed for outcome indicators, coverage rates, regional comparisons, quarterly results.",
      },
      auth: {
        title: "Sign in to MEVA AI",
        subtitle: "Continue with email or Google",
        email: "Email", password: "Password",
        signIn: "Sign in", signUp: "Create account", google: "Continue with Google",
        toggleToSignUp: "No account? Sign up", toggleToSignIn: "Have an account? Sign in",
        loading: "Please wait...",
      },
      app: {
        datasets: "Datasets", newDataset: "New dataset", conversations: "Conversations",
        newChat: "New conversation", explorer: "Data Explorer", askMeva: "Ask MEVA",
        loadingInsights: "MEVA is reading your dataset...",
        noDatasets: "No dataset yet", noDatasetsHint: "Upload a file or load the demo dataset to get started.",
        emptyChat: "Ask anything about your data",
        emptyChatHint: "Tendencies, underperforming regions, executive summary, recommendations...",
        knowledge: "Knowledge base", compare: "Compare", dashboard: "Dashboard", report: "Report",
      },
      upload: {
        title: "Import your project data",
        sub: "Drop a CSV, Excel (.xlsx), JSON file or load the demo M&E dataset.",
        drop: "Drop file or click to browse",
        accepted: "CSV · Excel · JSON",
        spssNote: "SPSS (.sav) support is on the roadmap.",
        loadDemo: "Load demo M&E dataset",
        importing: "Importing...",
      },
      explorer: {
        rows: "Rows", cols: "Columns", missing: "Missing values", duplicates: "Duplicate rows",
        columnStats: "Column statistics", preview: "Sample preview", autoCharts: "Auto charts",
        insights: "AI Insights", chatAboutThis: "Chat with MEVA about this dataset",
        advanced: "Advanced analytics", crosstab: "Cross-tabulation", correlation: "Correlations",
        openDashboard: "Open dashboard", openReport: "Generate report", openClean: "Clean data",
      },
      insights: {
        summary: "Executive summary", findings: "Key findings", quality: "Data quality", recos: "Recommendations",
      },
      chat: {
        placeholder: "Ask MEVA about trends, gaps, recommendations...",
        send: "Send", thinking: "MEVA is thinking...",
        suggestions: [
          "Generate an executive summary",
          "Which regions are underperforming?",
          "What data quality issues should I worry about?",
          "Suggest M&E recommendations",
        ],
        sources: "Sources",
      },
      knowledge: {
        title: "M&E Knowledge Base",
        sub: "Upload your M&E guides, evaluation reports, frameworks. MEVA will use them to answer your questions (RAG).",
        drop: "Drop a PDF, DOCX or TXT (max 5 MB)",
        ingesting: "Indexing document...",
        empty: "No documents yet. Add OECD-DAC, UNEG, your project frameworks or past evaluation reports.",
        chunks: "passages",
      },
      report: {
        title: "M&E Report Generator",
        sub: "Generate a complete report (executive summary, methodology, results, recommendations) ready to share.",
        generate: "Generate report", regenerate: "Regenerate",
        downloadPdf: "Download PDF", downloadDocx: "Download Word",
        loading: "MEVA is drafting your report...",
        infographic: "Infographic", narrative: "Narrative",
        template: "Template:", enrichWithAi: "Enrich with AI narrative", regenerateAi: "Re-run AI narrative",
      },
      dashboard: {
        title: "Interactive Dashboard", filters: "Filters",
        chartType: "Chart type", category: "Category", value: "Value", agg: "Aggregation",
        sum: "Sum", avg: "Average", count: "Count", min: "Min", max: "Max",
        exportHtml: "Export HTML",
      },
      compare: {
        title: "Compare datasets",
        sub: "Select 2–3 datasets to align on shared columns and compare indicators side by side.",
        pick: "Pick datasets", common: "Common columns",
      },
      clean: {
        title: "Data cleaning & curation",
        sub: "Detect duplicates, missing values, outliers and inconsistencies — fix in one click and save a cleaned version.",
        issues: "Detected issues", allClean: "No issue detected — your sample looks clean.",
        bulk: "Bulk actions", history: "History", noHistory: "No action yet.",
        removeDuplicates: "Remove all duplicates",
        dropMissing: "Drop rows with any missing value",
        save: "Save as new dataset", reset: "Reset",
      },
      context: {
        label: "Analysis context:",
        generic: "Generic", humanitarian: "Humanitarian", development: "Development",
        budget: "Budget / Finance", for_profit: "For-profit", health: "Health", education: "Education",
      },
    },
  },
  fr: {
    translation: {
      brand: { tagline: "Votre copilote suivi-évaluation de projets" },
      nav: { signIn: "Se connecter", signOut: "Déconnexion", getStarted: "Commencer", dashboard: "Ouvrir l'app", knowledge: "Base de connaissances" },
      landing: {
        hero1: "Transformez vos données projet en",
        hero2: "décisions M&E",
        sub: "MEVA AI importe vos fichiers CSV, Excel, JSON ou SPSS et vous donne un copilote IA qui explique les tendances, signale les anomalies et rédige des insights prêts pour vos rapports — conçu pour ONG, agences ONU et ministères.",
        cta: "Commencer gratuitement",
        ctaDemo: "Essayer avec les données démo",
        f1Title: "Import plug-and-play",
        f1Body: "CSV, Excel, JSON. Profilage automatique : valeurs manquantes, doublons, distributions.",
        f2Title: "Insights IA",
        f2Body: "Copilote conversationnel nourri du schéma, de l'échantillon et des stats de votre dataset.",
        f3Title: "Prêt pour le M&E",
        f3Body: "Conçu pour les indicateurs de résultats, taux de couverture, comparaisons régionales, résultats trimestriels.",
      },
      auth: {
        title: "Connectez-vous à MEVA AI",
        subtitle: "Continuer avec un email ou Google",
        email: "Email", password: "Mot de passe",
        signIn: "Se connecter", signUp: "Créer un compte", google: "Continuer avec Google",
        toggleToSignUp: "Pas de compte ? S'inscrire", toggleToSignIn: "Déjà inscrit ? Se connecter",
        loading: "Veuillez patienter...",
      },
      app: {
        datasets: "Datasets", newDataset: "Nouveau dataset", conversations: "Conversations",
        newChat: "Nouvelle conversation", explorer: "Explorateur", askMeva: "Demander à MEVA",
        loadingInsights: "MEVA lit votre dataset...",
        noDatasets: "Aucun dataset", noDatasetsHint: "Importez un fichier ou chargez le dataset de démo pour commencer.",
        emptyChat: "Posez n'importe quelle question sur vos données",
        emptyChatHint: "Tendances, régions sous-performantes, résumé exécutif, recommandations...",
        knowledge: "Base de connaissances", compare: "Comparer", dashboard: "Dashboard", report: "Rapport",
      },
      upload: {
        title: "Importez vos données projet",
        sub: "Déposez un fichier CSV, Excel (.xlsx), JSON, ou chargez le dataset M&E de démonstration.",
        drop: "Déposez un fichier ou cliquez pour parcourir",
        accepted: "CSV · Excel · JSON",
        spssNote: "Support SPSS (.sav) prévu prochainement.",
        loadDemo: "Charger le dataset M&E de démo",
        importing: "Importation...",
      },
      explorer: {
        rows: "Lignes", cols: "Colonnes", missing: "Valeurs manquantes", duplicates: "Lignes dupliquées",
        columnStats: "Statistiques par colonne", preview: "Aperçu", autoCharts: "Graphiques auto",
        insights: "Insights IA", chatAboutThis: "Discuter avec MEVA sur ce dataset",
        advanced: "Analyses avancées", crosstab: "Tableau croisé", correlation: "Corrélations",
        openDashboard: "Ouvrir le dashboard", openReport: "Générer un rapport", openClean: "Nettoyer les données",
      },
      insights: {
        summary: "Résumé exécutif", findings: "Constats clés", quality: "Qualité des données", recos: "Recommandations",
      },
      chat: {
        placeholder: "Demandez à MEVA tendances, écarts, recommandations...",
        send: "Envoyer", thinking: "MEVA réfléchit...",
        suggestions: [
          "Génère un résumé exécutif",
          "Quelles régions sous-performent ?",
          "Quels problèmes de qualité dois-je surveiller ?",
          "Propose des recommandations M&E",
        ],
        sources: "Sources",
      },
      knowledge: {
        title: "Base de connaissances M&E",
        sub: "Uploade tes guides M&E, rapports d'évaluation, cadres logiques. MEVA s'en servira pour répondre (RAG).",
        drop: "Dépose un PDF, DOCX ou TXT (max 5 Mo)",
        ingesting: "Indexation du document...",
        empty: "Aucun document. Ajoute les guides OCDE-CAD, UNEG, tes cadres logiques ou rapports d'évaluation.",
        chunks: "passages",
      },
      report: {
        title: "Générateur de rapport M&E",
        sub: "Génère un rapport complet (résumé exécutif, méthodo, résultats, recommandations) prêt à partager.",
        generate: "Générer le rapport", regenerate: "Regénérer",
        downloadPdf: "Télécharger PDF", downloadDocx: "Télécharger Word",
        loading: "MEVA rédige ton rapport...",
        infographic: "Infographique", narrative: "Narratif",
        template: "Template :", enrichWithAi: "Enrichir avec narratif IA", regenerateAi: "Régénérer narratif IA",
      },
      dashboard: {
        title: "Dashboard interactif", filters: "Filtres",
        chartType: "Type de graphique", category: "Catégorie", value: "Valeur", agg: "Agrégation",
        sum: "Somme", avg: "Moyenne", count: "Nombre", min: "Min", max: "Max",
        exportHtml: "Export HTML",
      },
      compare: {
        title: "Comparer les datasets",
        sub: "Sélectionne 2 à 3 datasets pour aligner sur les colonnes communes et comparer les indicateurs.",
        pick: "Choisir les datasets", common: "Colonnes communes",
      },
      clean: {
        title: "Nettoyage & apuration des données",
        sub: "Détecte doublons, valeurs manquantes, outliers et incohérences — corrige en un clic et sauvegarde une version nettoyée.",
        issues: "Problèmes détectés", allClean: "Aucun problème détecté — l'échantillon est propre.",
        bulk: "Actions globales", history: "Historique", noHistory: "Aucune action effectuée.",
        removeDuplicates: "Supprimer tous les doublons",
        dropMissing: "Supprimer les lignes incomplètes",
        save: "Sauvegarder comme nouveau dataset", reset: "Réinitialiser",
      },
      context: {
        label: "Contexte d'analyse :",
        generic: "Générique", humanitarian: "Humanitaire", development: "Développement",
        budget: "Budget / Finance", for_profit: "Privé / Business", health: "Santé", education: "Éducation",
      },
    },
  },
} as const;

let initialised = false;
export function initI18n() {
  if (initialised) return i18n;
  initialised = true;
  const isBrowser = typeof window !== "undefined";
  const chain = isBrowser
    ? i18n.use(LanguageDetector).use(initReactI18next)
    : i18n.use(initReactI18next);
  chain.init({
    resources,
    lng: isBrowser ? undefined : "en",
    fallbackLng: "en",
    supportedLngs: ["en", "fr"],
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  });
  return i18n;
}

// Initialise synchronously at module load so SSR + first client render
// have translations available (fixes hydration mismatch).
initI18n();

export { i18n };