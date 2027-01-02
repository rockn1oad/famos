"use client";

import { useState } from "react";

import { createVideoUpload, discardVideo } from "@/app/(app)/goalie/actions";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

const MAX_MB = 100;
const BY_EXTENSION: Record<string, string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};

/**
 * Upload your own video for a drill. The file goes from the browser straight
 * to storage (too big to pass through the app); the form only carries its
 * path, in a hidden field, and saves it with the rest of the drill.
 */
export function VideoField({
  name,
  initialPath,
  initialSrc,
  onBusyChange,
}: {
  name: string;
  initialPath: string | null;
  initialSrc: string | null;
  /** The form's Save button waits while a video is still uploading. */
  onBusyChange: (busy: boolean) => void;
}) {
  const [path, setPath] = useState(initialPath);
  const [src, setSrc] = useState(initialSrc);
  // Uploaded in this session but not saved yet: safe to throw away.
  const [fresh, setFresh] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();

  async function choose(file: File) {
    setError(undefined);
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    const type = file.type || BY_EXTENSION[ext] || "";
    if (!Object.values(BY_EXTENSION).includes(type)) {
      setError("Use an MP4, MOV or WebM video.");
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(
        `That video is ${Math.round(file.size / 1024 / 1024)} MB. The limit is ${MAX_MB} MB: trim it or record a shorter clip.`,
      );
      return;
    }

    setUploading(true);
    onBusyChange(true);
    try {
      const ticket = await createVideoUpload(type);
      if ("message" in ticket) {
        setError(ticket.message);
        return;
      }
      const { error: uploadError } = await createClient()
        .storage.from("drill-videos")
        .uploadToSignedUrl(ticket.path, ticket.token, file, {
          contentType: type,
        });
      if (uploadError) {
        setError(
          /size|too large|exceed/i.test(uploadError.message)
            ? "That video is too big for the storage limit. Try a shorter clip."
            : "The upload didn't finish. Try again.",
        );
        return;
      }
      if (fresh) void discardVideo(fresh);
      if (src?.startsWith("blob:")) URL.revokeObjectURL(src);
      setFresh(ticket.path);
      setPath(ticket.path);
      setSrc(URL.createObjectURL(file));
    } catch {
      setError("The upload didn't finish. Check the connection and try again.");
    } finally {
      setUploading(false);
      onBusyChange(false);
    }
  }

  function remove() {
    if (fresh) void discardVideo(fresh);
    if (src?.startsWith("blob:")) URL.revokeObjectURL(src);
    setFresh(null);
    setPath(null);
    setSrc(null);
  }

  return (
    <div className="flex flex-col gap-2">
      <input type="hidden" name={name} value={path ?? ""} />
      {src && (
        <video
          src={src}
          controls
          playsInline
          preload="metadata"
          className="max-h-72 w-full rounded-lg bg-black"
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          asChild
          disabled={uploading}
        >
          <label
            className={
              uploading ? "pointer-events-none opacity-50" : "cursor-pointer"
            }
          >
            {uploading
              ? "Uploading… keep this open"
              : src
                ? "Replace video"
                : "Upload a video"}
            <input
              type="file"
              accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
              className="sr-only"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void choose(file);
              }}
            />
          </label>
        </Button>
        {src && !uploading && (
          <Button type="button" size="sm" variant="ghost" onClick={remove}>
            Remove video
          </Button>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        MP4, MOV or WebM, up to {MAX_MB} MB. Coaches can play it on their page.
      </p>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
