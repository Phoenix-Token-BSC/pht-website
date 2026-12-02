import Link from "next/link";
import { clsx } from "clsx";
import { formatPostDate, postUrl, type BlogPostSummary } from "@/lib/blog/shared";
import { AuthorAvatar, CoverImage } from "./PostMedia";

export function PostMeta({ post, className }: { post: BlogPostSummary; className?: string }) {
  return (
    <div className={clsx("flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium tracking-wide text-neutral-400", className)}>
      <span className="text-orange-400 uppercase">{post.category}</span>
      <span aria-hidden className="text-neutral-600">/</span>
      <time dateTime={new Date(post.publishedAt).toISOString()}>{formatPostDate(post.publishedAt)}</time>
      <span aria-hidden className="text-neutral-600">·</span>
      <span>{post.readingMinutes} min read</span>
    </div>
  );
}

export function PostCard({ post }: { post: BlogPostSummary }) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.025] transition-colors duration-300 hover:border-orange-500/40 hover:bg-white/[0.04]">
      <div className="relative aspect-[16/9] overflow-hidden bg-black/40">
        <CoverImage
          src={post.imageUrl}
          alt=""
          sizes="(min-width: 1024px) 384px, (min-width: 768px) 50vw, 100vw"
          className="transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      </div>
      <div className="flex flex-1 flex-col p-5 md:p-6">
        <PostMeta post={post} className="mb-3" />
        <h3 className="mb-2 text-lg font-bold leading-snug text-white line-clamp-2 md:text-xl">
          {/* Stretched link: the whole card is clickable, with one focusable element. */}
          <Link href={postUrl(post.slug)} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-orange-500">
            {post.title}
          </Link>
        </h3>
        <p className="mb-5 text-sm leading-relaxed text-neutral-400 line-clamp-3">{post.excerpt}</p>
        <div className="mt-auto flex items-center gap-2.5 border-t border-white/[0.06] pt-4">
          <AuthorAvatar author={post.author} size={24} />
          <span className="text-xs font-medium text-neutral-300">{post.author.name}</span>
          <span className="ml-auto text-xs font-semibold text-orange-400 opacity-0 transition-opacity group-hover:opacity-100">
            Read →
          </span>
        </div>
      </div>
    </article>
  );
}

export function FeaturedPost({ post }: { post: BlogPostSummary }) {
  return (
    <article className="group relative grid overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.025] transition-colors duration-300 hover:border-orange-500/40 md:grid-cols-[1.15fr_1fr]">
      <div className="relative aspect-[16/9] overflow-hidden bg-black/40 md:aspect-auto md:min-h-[360px]">
        <CoverImage
          src={post.imageUrl}
          alt=""
          priority
          sizes="(min-width: 1280px) 680px, (min-width: 768px) 55vw, 100vw"
          className="transition-transform duration-700 ease-out group-hover:scale-[1.03]"
        />
        <span className="absolute left-4 top-4 rounded-full bg-orange-500 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-black">
          Latest
        </span>
      </div>
      <div className="flex flex-col justify-center p-6 md:p-10">
        <PostMeta post={post} className="mb-4" />
        <h2 className="mb-4 text-2xl font-bold leading-tight tracking-tight text-white md:text-[2.1rem] font-[family-name:var(--font-space-grotesk)]">
          <Link href={postUrl(post.slug)} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-3xl focus-visible:after:ring-2 focus-visible:after:ring-orange-500">
            {post.title}
          </Link>
        </h2>
        <p className="mb-8 text-base leading-relaxed text-neutral-300 line-clamp-3 md:text-lg">{post.excerpt}</p>
        <div className="mt-auto flex items-center gap-3">
          <AuthorAvatar author={post.author} size={36} />
          <span className="text-sm font-semibold text-white">{post.author.name}</span>
          <span className="ml-auto inline-flex items-center gap-1.5 text-sm font-bold text-orange-400 transition-transform group-hover:translate-x-1">
            Read article →
          </span>
        </div>
      </div>
    </article>
  );
}
