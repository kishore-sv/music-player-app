import { Buffer } from "buffer";

import { preparePathForTagReading } from "@/lib/audioTagUri";

// Metro resolves the package subpath reliably (bare "jsmediatags" can fail).
const jsmediatags = require("jsmediatags/build2/jsmediatags.js") as {
  read: (
    uri: string,
    handlers: {
      onSuccess: (result: { tags: Record<string, unknown> }) => void;
      onFailure: (error: unknown) => void;
    },
  ) => void;
};

export interface Id3Tags {
  title?: string;
  artist?: string;
  album?: string;
  artworkUri?: string;
}

function bytesToDataUri(data: ArrayLike<number>, mime: string): string {
  const bytes = Uint8Array.from(data as ArrayLike<number>);
  return `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`;
}

function normalizeMime(format: string | undefined): string {
  if (!format) return "image/jpeg";
  if (format.includes("/")) return format;
  return `image/${format}`;
}

export async function readId3Tags(fileUri: string): Promise<Id3Tags> {
  const tagPath = await preparePathForTagReading(fileUri);
  if (!tagPath) return {};

  return new Promise((resolve) => {
    jsmediatags.read(tagPath, {
      onSuccess: (result) => {
        const tags = result.tags;
        let artworkUri: string | undefined;
        const picture = tags.picture as
          | { data: ArrayLike<number>; format?: string }
          | undefined;
        if (picture?.data?.length) {
          try {
            artworkUri = bytesToDataUri(
              picture.data,
              normalizeMime(picture.format),
            );
          } catch {
            artworkUri = undefined;
          }
        }

        const asStr = (v: unknown) =>
          typeof v === "string" ? v.trim() || undefined : undefined;

        resolve({
          title: asStr(tags.title),
          artist: asStr(tags.artist),
          album: asStr(tags.album),
          artworkUri,
        });
      },
      onFailure: () => {
        resolve({});
      },
    });
  });
}

/** Parse common filename patterns when ID3 tags are missing. */
export function parseFilenameMetadata(filename: string): {
  title: string;
  artist?: string;
} {
  const base = filename.replace(/\.[^/.]+$/, "").trim();
  const dashMatch = /^(.+?)\s*[-–—]\s*(.+)$/.exec(base);
  if (dashMatch) {
    const left = dashMatch[1]!.trim();
    const right = dashMatch[2]!.trim();
    if (/^\d{1,3}$/.test(left) || /^\d{1,3}[.)]\s*$/.test(left)) {
      return { title: right };
    }
    return { title: right, artist: left };
  }

  const trackNumMatch = /^\d{1,3}[.)]\s*(.+)$/.exec(base);
  if (trackNumMatch) {
    return { title: trackNumMatch[1]!.trim() };
  }

  return { title: base || "Unknown Title" };
}

function isNumericAlbumId(value: string | undefined): boolean {
  if (!value) return false;
  return /^-?\d+$/.test(value.trim());
}

export async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  mapper: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await mapper(items[index]!, index);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}

export { isNumericAlbumId };
