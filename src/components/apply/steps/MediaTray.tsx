import { Check, Play, Plus, RotateCcw, X, AlertCircle } from "lucide-react";
import {
  MAX_MEDIA_ITEMS,
  MediaItem,
  formatDuration,
} from "@/lib/mediaUpload";

const UploadRing = ({ progress }: { progress: number }) => {
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, progress)) / 100) * circumference;

  return (
    <div className="relative w-11 h-11">
      <svg className="w-11 h-11 -rotate-90" viewBox="0 0 40 40">
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          strokeWidth="3"
          className="stroke-background/40"
        />
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          className="stroke-primary transition-[stroke-dashoffset] duration-300 ease-out"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold text-primary-foreground">
        {Math.round(progress)}%
      </span>
    </div>
  );
};

interface MediaTrayProps {
  items: MediaItem[];
  onAdd: () => void;
  onRemove: (id: string) => void;
  onSetCover: (id: string) => void;
  onRetry: (id: string) => void;
}

export const MediaTray = ({ items, onAdd, onRemove, onSetCover, onRetry }: MediaTrayProps) => {
  const cover = items[0];
  const uploading = items.filter((i) => i.status === "uploading").length;
  const failed = items.filter((i) => i.status === "error").length;
  const settled = items.filter((i) => i.status === "done" || i.status === "ready").length;

  return (
    <div className="space-y-3 animate-fade-in">
      {/* Cover preview */}
      <div className="relative overflow-hidden rounded-2xl bg-muted/60">
        {cover.previewUrl ? (
          <img
            src={cover.previewUrl}
            alt="Cover preview"
            className="h-56 w-full object-cover sm:h-64"
          />
        ) : (
          <div className="flex h-56 w-full items-center justify-center text-sm text-muted-foreground sm:h-64">
            {cover.kind === "video" ? "Video attached" : "Photo attached"}
          </div>
        )}

        <div className="absolute top-3 left-3 flex items-center gap-2">
          <span className="rounded-lg bg-background/90 px-2.5 py-1 text-xs font-medium text-foreground backdrop-blur-sm">
            Cover
          </span>
          {cover.kind === "video" && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-background/90 backdrop-blur-sm px-2.5 py-1 text-xs font-medium text-foreground">
              <Play className="w-3 h-3" />
              {cover.durationSec ? formatDuration(cover.durationSec) : "Video"}
            </span>
          )}
        </div>
      </div>

      {/* Status line */}
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-foreground">
          {items.length} of {MAX_MEDIA_ITEMS} added
        </span>
        <span
          className={
            failed
              ? "text-destructive font-medium"
              : uploading
                ? "text-muted-foreground"
                : "text-primary font-medium"
          }
        >
          {failed
            ? `${failed} failed — tap retry`
            : uploading
              ? `Uploading ${uploading}…`
              : `${settled} ready`}
        </span>
      </div>

      {/* Thumbnails */}
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
        {items.map((item, index) => (
          <div
            key={item.id}
            className={`group relative aspect-square overflow-hidden rounded-xl bg-muted/60 ${
              index === 0 ? "shadow-[0_0_0_2px_hsl(var(--primary))]" : ""
            }`}
          >
            <button
              type="button"
              onClick={() => onSetCover(item.id)}
              aria-label={index === 0 ? "Cover media" : "Make this the cover"}
              className="absolute inset-0"
            >
              {item.previewUrl ? (
                <img
                  src={item.previewUrl}
                  alt={`Media ${index + 1}`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="w-full h-full flex items-center justify-center">
                  <Play className="w-5 h-5 text-muted-foreground" />
                </span>
              )}
            </button>

            {/* Status overlay */}
            {item.status === "uploading" && (
              <div className="absolute inset-0 bg-foreground/55 flex items-center justify-center pointer-events-none">
                <UploadRing progress={item.progress} />
              </div>
            )}
            {item.status === "error" && (
              <button
                type="button"
                onClick={() => onRetry(item.id)}
                className="absolute inset-0 bg-destructive/70 flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-destructive-foreground"
              >
                <RotateCcw className="w-4 h-4" />
                Retry
              </button>
            )}
            {(item.status === "done" || item.status === "ready") && (
              <span
                className={`absolute bottom-1 left-1 w-5 h-5 rounded-full flex items-center justify-center shadow-sm ${
                  item.status === "done" ? "bg-primary" : "bg-background/90"
                }`}
                title={item.status === "done" ? "Uploaded" : "Ready to upload"}
              >
                {item.status === "done" ? (
                  <Check className="w-3 h-3 text-primary-foreground" />
                ) : (
                  <Check className="w-3 h-3 text-primary" />
                )}
              </span>
            )}

            {item.kind === "video" && item.durationSec ? (
              <span className="absolute bottom-1 right-1 rounded bg-background/85 px-1 text-[10px] font-medium text-foreground">
                {formatDuration(item.durationSec)}
              </span>
            ) : null}

            {/* A 40px tap area around the small round × (it was 24px). */}
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              aria-label={`Remove media ${index + 1}`}
              className="group/remove absolute top-0 right-0 flex h-10 w-10 items-start justify-end p-1 outline-none"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-background/90 shadow-sm backdrop-blur-sm transition-colors group-hover/remove:bg-background group-focus-visible/remove:ring-2 group-focus-visible/remove:ring-ring">
                <X className="w-3.5 h-3.5 text-foreground" aria-hidden="true" />
              </span>
            </button>
          </div>
        ))}

        {items.length < MAX_MEDIA_ITEMS && (
          <button
            type="button"
            onClick={onAdd}
            aria-label="Add more media"
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl bg-muted/70 text-muted-foreground
              transition-[background-color,transform] duration-200 hover:bg-muted hover:text-foreground active:scale-[0.97]"
          >
            <Plus className="w-5 h-5" />
            <span className="text-[10px] font-medium">Add</span>
          </button>
        )}
      </div>

      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
        <span>
          Tap a thumbnail to make it the cover. Photos up to 10 MB, videos up to 100 MB and 90
          seconds.
        </span>
      </p>
    </div>
  );
};
