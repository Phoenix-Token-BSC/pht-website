import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { getPostBySlug, getPublishedSummaries, getRelatedPosts } from "@/lib/blog/queries";
import { SITE_URL, extractToc, formatPostDate, plainExcerpt, postUrl } from "@/lib/blog/shared";
import { Markdown } from "@/components/blog/Markdown";
import { PostCard } from "@/components/blog/PostCard";
import { AuthorAvatar, CoverImage } from "@/components/blog/PostMedia";
import { ReadingProgress, ShareBar, TableOfContents } from "@/components/blog/ArticleChrome";

export const revalidate = 3600;

type Props = { params: Promise<{ slug: string }> };

/** Pre-render every published post at build time. New posts render on first request. */
export async function generateStaticParams() {
  const posts = await getPublishedSummaries();
  return posts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const result = await getPostBySlug(slug);
  if (result.kind !== "found") {
    return { title: "Article Not Found | Phoenix Token" };
  }
  const { post } = result;
  const title = post.seo?.metaTitle || post.title;
  const description = post.seo?.metaDescription || post.excerpt || plainExcerpt(post.content);
  const url = `${SITE_URL}${postUrl(post.slug)}`;

  return {
    title: `${title} | Phoenix Token Blog`,
    description,
    keywords: post.seo?.keywords?.length ? post.seo.keywords : post.tags,
    authors: post.author.name ? [{ name: post.author.name }] : undefined,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: "article",
      publishedTime: new Date(post.publishedAt).toISOString(),
      ...(post.updatedAt && { modifiedTime: new Date(post.updatedAt).toISOString() }),
      section: post.category,
      tags: post.tags,
      ...(post.imageUrl && { images: [{ url: post.imageUrl, width: 1200, height: 630, alt: title }] }),
    },
    twitter: {
      card: post.imageUrl ? "summary_large_image" : "summary",
      title,
      description,
      ...(post.imageUrl && { images: [post.imageUrl] }),
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const result = await getPostBySlug(slug);
  if (result.kind === "redirect") permanentRedirect(postUrl(result.slug));
  if (result.kind === "missing") notFound();

  const { post } = result;
  const [related, toc] = [await getRelatedPosts(post), extractToc(post.content)];
  const url = `${SITE_URL}${postUrl(post.slug)}`;
  const showToc = toc.length >= 3;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    image: post.imageUrl ? [post.imageUrl] : undefined,
    datePublished: new Date(post.publishedAt).toISOString(),
    dateModified: new Date(post.updatedAt ?? post.publishedAt).toISOString(),
    author: { "@type": "Person", name: post.author.name },
    publisher: { "@type": "Organization", name: "Phoenix Token", url: SITE_URL },
    mainEntityOfPage: url,
    articleSection: post.category,
    keywords: post.tags.join(", "),
  };

  return (
    <div className="min-h-screen bg-[#250000] text-white selection:bg-orange-500 selection:text-black">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <ReadingProgress targetId="article-body" />

      <article className="mx-auto max-w-6xl px-4 pb-20 pt-32 md:px-8 md:pt-36">
        <Link
          href="/blog"
          className="mb-10 inline-flex items-center gap-2 text-sm font-semibold text-neutral-400 transition-colors hover:text-orange-400"
        >
          <ArrowLeft className="h-4 w-4" /> All articles
        </Link>

        <header className="mx-auto mb-10 max-w-3xl md:mb-14">
          <div className="mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold uppercase tracking-wider">
            <Link href={`/blog?category=${encodeURIComponent(post.category)}`} className="text-orange-400 hover:text-orange-300">
              {post.category}
            </Link>
            <span className="text-neutral-600">·</span>
            <span className="text-neutral-400">{post.readingMinutes} min read</span>
          </div>

          <h1 className="mb-6 text-4xl font-bold leading-[1.1] tracking-tight text-white md:text-5xl lg:text-[3.5rem] font-[family-name:var(--font-space-grotesk)]">
            {post.title}
          </h1>
          {post.excerpt && <p className="mb-8 text-lg leading-relaxed text-neutral-300 md:text-xl">{post.excerpt}</p>}

          <div className="flex flex-wrap items-center justify-between gap-4 border-y border-white/[0.08] py-4">
            <div className="flex items-center gap-3">
              <AuthorAvatar author={post.author} size={40} />
              <div className="leading-tight">
                <p className="text-sm font-semibold text-white">{post.author.name}</p>
                <p className="text-xs text-neutral-400">
                  <time dateTime={new Date(post.publishedAt).toISOString()}>{formatPostDate(post.publishedAt)}</time>
                  {post.updatedAt && post.updatedAt - post.publishedAt > 86_400_000 && (
                    <> · Updated {formatPostDate(post.updatedAt)}</>
                  )}
                </p>
              </div>
            </div>
            <ShareBar title={post.title} url={url} />
          </div>
        </header>

        {post.imageUrl && (
          <div className="relative mx-auto mb-12 aspect-[16/9] max-w-5xl overflow-hidden rounded-3xl border border-white/[0.08] bg-black/40 md:mb-16">
            <CoverImage src={post.imageUrl} alt={post.title} priority sizes="(min-width: 1024px) 1024px, 100vw" />
          </div>
        )}

        <div className={showToc ? "lg:grid lg:grid-cols-[minmax(0,1fr)_220px] lg:gap-14 xl:grid-cols-[minmax(0,1fr)_240px]" : ""}>
          <div id="article-body" className={showToc ? "mx-auto max-w-3xl lg:mx-0 lg:ml-auto" : "mx-auto max-w-3xl"}>
            {showToc && (
              <details className="mb-10 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 lg:hidden">
                <summary className="cursor-pointer text-sm font-semibold text-white">On this page</summary>
                <ul className="mt-3 space-y-2 text-sm">
                  {toc.map((t) => (
                    <li key={t.id} className={t.level === 3 ? "pl-4" : ""}>
                      <a href={`#${t.id}`} className="text-neutral-400 hover:text-orange-400">{t.text}</a>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            <Markdown>{post.content}</Markdown>

            {post.tags.length > 0 && (
              <div className="mt-12 flex flex-wrap gap-2">
                {post.tags.map((tag) => (
                  <Link
                    key={tag}
                    href={`/blog?q=${encodeURIComponent(tag)}`}
                    className="rounded-full border border-white/10 px-3 py-1 text-xs font-medium text-neutral-300 transition-colors hover:border-orange-500 hover:text-orange-400"
                  >
                    #{tag}
                  </Link>
                ))}
              </div>
            )}

            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-6">
              <p className="text-sm text-neutral-400">Enjoyed this article? Share it with the community.</p>
              <ShareBar title={post.title} url={url} />
            </div>
          </div>

          {showToc && (
            <aside className="hidden lg:block">
              <div className="sticky top-32">
                <TableOfContents items={toc} />
              </div>
            </aside>
          )}
        </div>
      </article>

      {related.length > 0 && (
        <section aria-label="Related articles" className="border-t border-white/[0.06] bg-black/20">
          <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20">
            <div className="mb-8 flex items-end justify-between gap-4">
              <h2 className="text-2xl font-bold text-white md:text-3xl">Keep reading</h2>
              <Link href="/blog" className="text-sm font-semibold text-orange-400 hover:text-orange-300">
                View all →
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {related.map((p) => (
                <PostCard key={p.id} post={p} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
