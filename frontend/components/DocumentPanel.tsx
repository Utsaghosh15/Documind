"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2, BarChart3 } from "lucide-react";
import { toast } from "sonner";
import { listDocuments, deleteDocument, uploadPdf, type DocumentItem } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { UploadZone } from "./UploadZone";
import { EmbeddingVisualization } from "./EmbeddingVisualization";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  } catch {
    return iso;
  }
}

interface DocumentPanelProps {
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
}

export function DocumentPanel({ selectedIds, onSelectionChange }: DocumentPanelProps) {
  const queryClient = useQueryClient();
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [vizOpen, setVizOpen] = useState(false);
  const [vizDocument, setVizDocument] = useState<{ documentId: string; filename: string } | null>(null);

  const { data: documents = [], isLoading } = useQuery({
    queryKey: ["documents"],
    queryFn: listDocuments
  });

  const deleteMutation = useMutation({
    mutationFn: deleteDocument,
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      onSelectionChange(selectedIds.filter((i) => i !== id));
      toast.success("Document deleted");
    },
    onError: (err: Error) => toast.error(err.message || "Delete failed")
  });

  const handleUpload = async (file: File) => {
    setUploadProgress(0);
    try {
      await uploadPdf(file, (pct) => setUploadProgress(pct));
      setUploadProgress(100);
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      toast.success(`Uploaded ${file.name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadProgress(null);
    }
  };

  const toggleDoc = (doc: DocumentItem) => {
    const next = selectedIds.includes(doc.documentId)
      ? selectedIds.filter((id) => id !== doc.documentId)
      : [...selectedIds, doc.documentId];
    onSelectionChange(next);
  };

  const totalChunks = documents.reduce((s, d) => s + d.totalChunks, 0);

  return (
    <div className="flex h-full w-[280px] shrink-0 flex-col border-r border-gray-200 bg-white">
      <div className="border-b border-gray-200 p-4">
        <h1 className="text-lg font-semibold text-black">DocuMind</h1>
        <p className="mt-0.5 text-xs text-gray-500">Ask anything about any document.</p>
        <Button
          variant="secondary"
          size="sm"
          className="mt-3 w-full gap-2"
          onClick={() => {
            setVizDocument(null);
            setVizOpen(true);
          }}
        >
          <BarChart3 className="h-4 w-4" />
          View all embeddings (3D)
        </Button>
      </div>
      <EmbeddingVisualization
        open={vizOpen}
        onOpenChange={(open) => {
          setVizOpen(open);
          if (!open) setVizDocument(null);
        }}
        documentId={vizDocument?.documentId}
        titleLabel={vizDocument ? vizDocument.filename : undefined}
      />

      <div className="flex-1 overflow-auto p-4 space-y-4">
        <UploadZone
          onUpload={handleUpload}
          onProgress={setUploadProgress}
          uploadProgress={uploadProgress}
        />

        <div>
          <div className="text-xs font-medium text-gray-500 mb-2">Documents</div>
          {isLoading ? (
            <p className="text-sm text-gray-400">Loading...</p>
          ) : documents.length === 0 ? (
            <p className="text-sm text-gray-400">No documents yet. Upload a PDF above.</p>
          ) : (
            <ul className="space-y-2">
              {documents.map((doc) => (
                <li
                  key={doc.documentId}
                  className="group flex items-start gap-2 rounded-md border border-gray-200 p-2 hover:border-gray-300"
                >
                  <Checkbox
                    checked={selectedIds.includes(doc.documentId)}
                    onCheckedChange={() => toggleDoc(doc)}
                    className="mt-0.5"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-900 truncate" title={doc.filename}>
                      {doc.filename.length > 30 ? `${doc.filename.slice(0, 30)}…` : doc.filename}
                    </p>
                    <p className="text-xs text-gray-500">
                      {formatFileSize(doc.fileSize)} · {formatDate(doc.uploadedAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5 opacity-0 group-hover:opacity-100">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => {
                        setVizDocument({ documentId: doc.documentId, filename: doc.filename });
                        setVizOpen(true);
                      }}
                      title="Visualize embedding chart"
                    >
                      <BarChart3 className="h-4 w-4 text-gray-500" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => deleteMutation.mutate(doc.documentId)}
                      disabled={deleteMutation.isPending}
                      title="Delete document"
                    >
                      <Trash2 className="h-4 w-4 text-gray-500" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {documents.length > 0 && (
            <p className="mt-3 text-xs text-gray-500">
              {documents.length} document{documents.length !== 1 ? "s" : ""}, {totalChunks} chunks
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
