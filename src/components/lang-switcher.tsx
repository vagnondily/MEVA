import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

export function LangSwitcher() {
  const { i18n } = useTranslation();
  const current = (i18n.language || "en").startsWith("fr") ? "fr" : "en";
  const next = current === "fr" ? "en" : "fr";
  return (
    <Button
      size="sm"
      variant="ghost"
      onClick={() => i18n.changeLanguage(next)}
      aria-label={`Switch to ${next.toUpperCase()}`}
      className="font-medium"
    >
      {current === "fr" ? "FR / EN" : "EN / FR"}
    </Button>
  );
}