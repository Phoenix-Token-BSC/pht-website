"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X, Calendar, User, Clock, Pencil } from "lucide-react";
import { clsx } from "clsx";
import { NewsArticle, NewsService } from "@/services/news.service";
import { formatPostDate } from "@/lib/blog/shared";
import { Markdown } from "@/components/blog/Markdown";

interface NewsDetailViewProps {
  article: NewsArticle | null;
  onClose: () => void;
}

export function NewsDetailView({ article, onClose }: NewsDetailViewProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!article) return setIsVisible(false);
    const frame = requestAnimationFrame(() => setIsVisible(true));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
    };
  }, [article, onClose]);

  if (!article) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end md:items-stretch" role="dialog" aria-modal="true" aria-label="Article preview">
      <div
        className={clsx("absolute inset-0 bg-black/30 backdrop-blur-sm transition-opacity duration-300", isVisible ? "opacity-100" : "opacity-0")}
        onClick={onClose}
      />

      <div
        className={clsx(
          "relative flex h-[90vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] md:h-full md:w-[720px] md:rounded-none lg:w-[820px]",
          isVisible ? "translate-y-0 md:translate-x-0" : "translate-y-full md:translate-y-0 md:translate-x-full"
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-neutral-100 px-6 py-4">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-neutral-400">Preview</h2>
          <div className="flex items-center gap-1">
            <Link href={`/admin/news/${article.id}`} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100">
              <Pencil className="h-4 w-4" /> Edit
            </Link>
            <button onClick={onClose} aria-label="Close preview" className="rounded-full p-2 text-neutral-500 hover:bg-neutral-100">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 md:p-10">
          <div className="mb-5 flex flex-wrap items-center gap-3 text-sm text-neutral-500">
            <span className={clsx("rounded px-2 py-0.5 text-xs font-bold", article.isPublished ? "bg-green-100 text-green-800" : "bg-neutral-200 text-neutral-700")}>
              {article.isPublished ? "PUBLISHED" : "DRAFT"}
            </span>
            <span className="flex items-center gap-1"><Calendar className="h-4 w-4" />{formatPostDate(article.publishedAt)}</span>
            <span className="flex items-center gap-1"><User className="h-4 w-4" />{article.author?.name || "Admin"}</span>
            <span className="flex items-center gap-1"><Clock className="h-4 w-4" />{NewsService.calculateReadTime(article.content || "")}</span>
          </div>

          <h1 className="mb-4 text-3xl font-bold leading-tight tracking-tight text-neutral-900 md:text-4xl font-[family-name:var(--font-space-grotesk)]">
            {article.title}
          </h1>
          {article.excerpt && <p className="mb-8 text-lg leading-relaxed text-neutral-600">{article.excerpt}</p>}

          {article.imageUrl && !article.imageUrl.includes("placehold.co") && (
            <div className="mb-10 aspect-video overflow-hidden rounded-2xl bg-neutral-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={article.imageUrl} alt={article.title} className="h-full w-full object-cover" />
            </div>
          )}

          <Markdown variant="light">{article.content || ""}</Markdown>
        </div>
      </div>
    </div>
  );
}
