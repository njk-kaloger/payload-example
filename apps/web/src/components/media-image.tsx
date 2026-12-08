import Image from "next/image";

import { cn } from "@/lib/cn";
import type { Media } from "@/payload-types";

/** An uploaded picture at its own proportions, with its required alt text. */
export function MediaImage({
  media,
  sizes,
  className,
  priority,
}: {
  media: Media;
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  if (!media.url || !media.width || !media.height) return null;
  return (
    <Image
      src={media.url}
      alt={media.alt}
      width={media.width}
      height={media.height}
      sizes={sizes}
      priority={priority}
      className={cn("h-auto w-full", className)}
    />
  );
}
