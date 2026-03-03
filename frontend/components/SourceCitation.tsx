"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { ChatSource } from "@/lib/api";

interface SourceCitationProps {
  source: ChatSource;
  className?: string;
}

function relevanceVariant(score: number): "green" | "yellow" | "red" {
  if (score >= 0.8) return "green";
  if (score >= 0.5) return "yellow";
  return "red";
}

export function SourceCitation({ source, className }: SourceCitationProps) {
  const variant = relevanceVariant(source.relevanceScore);
  const pct = Math.round(source.relevanceScore * 100);

  return (
    <Card className={cn("border-gray-200", className)}>
      <CardContent className="p-3">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-medium text-gray-700 truncate" title={source.filename}>
            {source.filename}
          </span>
          <Badge variant={variant} className="shrink-0 text-[10px]">
            {pct}%
          </Badge>
        </div>
        <p className="text-xs text-gray-500 line-clamp-2">{source.preview}</p>
      </CardContent>
    </Card>
  );
}
