"use client";

import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";

interface UploadZoneProps {
  onUpload: (file: File) => Promise<void>;
  onProgress?: (pct: number) => void;
  disabled?: boolean;
  uploadProgress: number | null;
}

export function UploadZone({ onUpload, onProgress, disabled, uploadProgress }: UploadZoneProps) {
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      const file = acceptedFiles[0];
      if (!file || disabled) return;
      onUpload(file).finally(() => onProgress?.(0));
    },
    [onUpload, onProgress, disabled]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"] },
    maxFiles: 1,
    disabled,
    multiple: false
  });

  return (
    <div className="space-y-2">
      <div
        {...getRootProps()}
        className={cn(
          "flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50/50 px-4 py-8 text-center transition-colors cursor-pointer hover:bg-gray-100/80",
          isDragActive && "border-gray-400 bg-gray-100"
        )}
      >
        <input {...getInputProps()} />
        <Upload className="mb-2 h-8 w-8 text-gray-500" />
        <p className="text-sm text-gray-600">Drop PDFs here or click to upload</p>
      </div>
      {uploadProgress != null && uploadProgress > 0 && uploadProgress < 100 && (
        <Progress value={uploadProgress} className="h-1" />
      )}
    </div>
  );
}
