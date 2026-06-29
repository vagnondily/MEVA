import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { DatasetUploader } from "@/components/dataset-uploader";

export const Route = createFileRoute("/_authenticated/app/new")({
  component: NewDataset,
});

function NewDataset() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-2xl font-bold tracking-tight">{t("upload.title")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t("upload.sub")}</p>
      <div className="mt-8">
        <DatasetUploader />
      </div>
    </div>
  );
}