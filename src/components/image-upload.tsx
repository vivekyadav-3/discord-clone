"use client";

import { useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ImageUploadProps {
  value: string;      // current image URL or base64
  onChange: (url: string) => void;
  disabled?: boolean;
}

const MAX_SIZE_MB = 4;

export const ImageUpload = ({ value, onChange, disabled }: ImageUploadProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const processFile = (file: File) => {
    setError(null);
    if (!file.type.startsWith("image/")) {
      setError("Please upload a valid image file.");
      return;
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      setError(`Image must be under ${MAX_SIZE_MB}MB.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      onChange(result);
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const isCustomImage = value && !value.includes("dicebear");

  return (
    <div className="flex flex-col items-center gap-y-2">
      {/* Image circle */}
      <div
        onClick={() => !disabled && inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "relative group w-20 h-20 rounded-full cursor-pointer transition-all duration-200 overflow-hidden ring-2",
          isDragging
            ? "ring-discord-brand scale-105"
            : "ring-discord-active hover:ring-discord-brand",
          disabled && "cursor-not-allowed opacity-60"
        )}
      >
        {isCustomImage ? (
          <>
            {/* Preview */}
            <img
              src={value}
              alt="Server icon"
              className="w-full h-full object-cover"
            />
            {/* Overlay on hover */}
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <Camera className="h-5 w-5 text-white" />
            </div>
          </>
        ) : (
          /* Empty state */
          <div className="w-full h-full bg-discord-active flex flex-col items-center justify-center gap-y-1">
            <Camera className="h-6 w-6 text-discord-text-muted group-hover:text-discord-brand transition-colors" />
            <span className="text-[9px] font-semibold text-discord-text-muted group-hover:text-discord-brand transition-colors uppercase tracking-wide">
              Upload
            </span>
          </div>
        )}
      </div>

      {/* Remove button */}
      {isCustomImage && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onChange(""); }}
          disabled={disabled}
          className="flex items-center gap-x-1 text-[11px] text-discord-danger hover:text-discord-danger/80 transition-colors"
        >
          <X className="h-3 w-3" />
          Remove
        </button>
      )}

      {/* Error */}
      {error && (
        <p className="text-[11px] text-discord-danger text-center">{error}</p>
      )}

      {/* Hidden input */}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
        disabled={disabled}
      />
    </div>
  );
};
