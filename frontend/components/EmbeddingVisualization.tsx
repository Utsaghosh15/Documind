"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import { getVisualizationData, type VisualizationPoint } from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from "@/components/ui/dialog";

const Plot = dynamic(() => import("react-plotly.js"), { ssr: false });

const COLORS = ["#2563eb", "#dc2626", "#16a34a", "#ca8a04", "#9333ea", "#0891b2", "#ea580c", "#be185d"];

function buildPlotData(points: VisualizationPoint[]) {
  if (points.length === 0) return [];
  const byDoc = new Map<string, VisualizationPoint[]>();
  for (const p of points) {
    const key = p.documentId || "unknown";
    if (!byDoc.has(key)) byDoc.set(key, []);
    byDoc.get(key)!.push(p);
  }
  const traces: Array<{
    x: number[];
    y: number[];
    z: number[];
    mode: "markers";
    type: "scatter3d";
    name: string;
    text: string[];
    hoverinfo: "text";
    marker: { size: number; color: string };
  }> = [];
  let colorIndex = 0;
  byDoc.forEach((pts, documentId) => {
    const color = COLORS[colorIndex % COLORS.length];
    colorIndex += 1;
    const first = pts[0];
    traces.push({
      x: pts.map((d) => d.x),
      y: pts.map((d) => d.y),
      z: pts.map((d) => d.z),
      mode: "markers",
      type: "scatter3d",
      name: first?.filename ?? documentId.slice(0, 8),
      text: pts.map((d) => `${d.filename} (chunk ${d.chunkIndex})\n${d.preview.slice(0, 80)}…`),
      hoverinfo: "text",
      marker: { size: 4, color }
    });
  });
  return traces;
}

interface EmbeddingVisualizationProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set, only this document's chunks are shown; otherwise all. */
  documentId?: string;
  /** Label for the modal title (e.g. document filename). */
  titleLabel?: string;
}

export function EmbeddingVisualization({
  open,
  onOpenChange,
  documentId,
  titleLabel
}: EmbeddingVisualizationProps) {
  const [points, setPoints] = useState<VisualizationPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError(null);
    getVisualizationData(documentId)
      .then((res) => setPoints(res.points ?? []))
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load visualization");
        setPoints([]);
      })
      .finally(() => setLoading(false));
  }, [open, documentId]);

  const plotData = buildPlotData(points);
  const hasData = plotData.length > 0;
  const title = titleLabel
    ? `Embedding space: ${titleLabel}`
    : "ChromaDB embedding space (3D)";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl" showClose>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            PCA-reduced view of chunk embeddings. Points are colored by document; hover for filename and chunk
            preview.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-[400px] flex-1 flex flex-col">
          {loading && (
            <div className="flex flex-1 items-center justify-center gap-2 text-gray-500">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Loading embeddings…</span>
            </div>
          )}
          {error && (
            <div className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</div>
          )}
          {!loading && !error && !hasData && (
            <div className="flex flex-1 items-center justify-center text-gray-500">
              No embeddings yet. Upload at least one document to see the visualization.
            </div>
          )}
          {!loading && !error && hasData && (
            <div className="h-[480px] w-full">
              <Plot
                data={plotData}
                layout={{
                  margin: { l: 0, r: 0, t: 24, b: 0 },
                  scene: {
                    xaxis: { title: "PC1" },
                    yaxis: { title: "PC2" },
                    zaxis: { title: "PC3" }
                  },
                  showlegend: true,
                  legend: { x: 1, y: 1, xanchor: "right" },
                  autosize: true
                }}
                config={{ responsive: true }}
                useResizeHandler
                style={{ width: "100%", height: "100%" }}
              />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
