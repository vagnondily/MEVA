import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listDatasets } from "@/lib/datasets.functions";

export const Route = createFileRoute("/_authenticated/app/")({
  component: AppIndex,
});

function AppIndex() {
  const nav = useNavigate();
  const fn = useServerFn(listDatasets);
  const { data, isLoading } = useQuery({ queryKey: ["datasets"], queryFn: () => fn() });

  useEffect(() => {
    if (isLoading) return;
    if (data && data.length > 0) {
      nav({ to: "/app/d/$datasetId", params: { datasetId: data[0].id }, replace: true });
    } else {
      nav({ to: "/app/new", replace: true });
    }
  }, [data, isLoading, nav]);

  return <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Loading...</div>;
}