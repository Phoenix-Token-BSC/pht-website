import Image from "next/image";
import { clsx } from "clsx";
import type { BlogAuthor } from "@/lib/blog/shared";

/** Hosts configured in next.config.ts images.remotePatterns. */
const OPTIMIZED_HOSTS = ["res.cloudinary.com", "lh3.googleusercontent.com"];

function isOptimizable(src: string) {
  try {
    return OPTIMIZED_HOSTS.includes(new URL(src).hostname);
  } catch {
    return src.startsWith("/");
  }
}

/** Cover image that uses next/image when the host is allowed, plain <img> otherwise. */
export function CoverImage({
  src,
  alt,
  sizes,
  priority,
  className,
}: {
  src?: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  if (!src) {
    return (
      <div
        aria-hidden
        className={clsx(
          "absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(249,115,22,0.35),transparent_60%),linear-gradient(135deg,#3a0a00,#120000)]",
          className
        )}
      >
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="font-[family-name:var(--font-fuzzy-bubbles)] text-3xl text-orange-500/40">Phoenix</span>
        </div>
      </div>
    );
  }
  if (isOptimizable(src)) {
    return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={clsx("object-cover", className)} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      className={clsx("absolute inset-0 h-full w-full object-cover", className)}
    />
  );
}

export function AuthorAvatar({ author, size = 32 }: { author: BlogAuthor; size?: number }) {
  const name = author.name || "Phoenix Team";
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-orange-500/15 font-bold text-orange-400 ring-1 ring-white/10"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {author.photoURL ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={author.photoURL} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}
