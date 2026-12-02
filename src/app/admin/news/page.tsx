"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import toast from "react-hot-toast";
import { Eye, ExternalLink, FileText, Image as ImageIcon, Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";

import { AdminHeader } from "@/components/admin/Header";
import { NewsDetailView } from "@/components/admin/NewsDetailView";
import { NewsService, NewsArticle } from "@/services/news.service";
import { formatPostDate, postUrl } from "@/lib/blog/shared";

type StatusFilter = "all" | "published" | "draft";

export default function NewsListPage() {
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [preview, setPreview] = useState<NewsArticle | null>(null);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    NewsService.getAll()
      .then(setNews)
      .catch(() => toast.error("Failed to load articles"))
      .finally(() => setLoading(false));
  }, []);

  const counts = useMemo(
    () => ({
      all: news.length,
      published: news.filter((n) => n.isPublished).length,
      draft: news.filter((n) => !n.isPublished).length,
    }),
    [news]
  );

  const visible = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return news.filter(
      (n) =>
        (status === "all" || (status === "published") === n.isPublished) &&
        (!q || [n.title, n.excerpt, n.category, ...(n.tags ?? [])].join(" ").toLowerCase().includes(q))
    );
  }, [news, status, deferredSearch]);

  const togglePublished = async (article: NewsArticle) => {
    setBusyId(article.id);
    const next = !article.isPublished;
    try {
      await NewsService.setPublished(article, next);
      setNews((prev) =>
        prev.map((n) =>
          n.id === article.id
            ? { ...n, isPublished: next, ...(next && !article.isPublished && { publishedAt: Date.now() }) }
            : n
        )
      );
      toast.success(next ? "Published" : "Moved to drafts");
    } catch {
      toast.error("Failed to update article");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (article: NewsArticle) => {
    if (!confirm(`Delete "${article.title}"? This cannot be undone.`)) return;
    setBusyId(article.id);
    try {
      await NewsService.delete(article.id, article.slug);
      setNews((prev) => prev.filter((n) => n.id !== article.id));
      toast.success("Article deleted");
    } catch {
      toast.error("Failed to delete article");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <AdminHeader title="Articles" />

      <main className="flex-1 overflow-auto p-4 md:p-6">
        <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center">
          <div className="flex rounded-lg bg-neutral-200/70 p-0.5" role="tablist" aria-label="Filter by status">
            {(["all", "published", "draft"] as const).map((s) => (
              <button
                key={s}
                role="tab"
                aria-selected={status === s}
                onClick={() => setStatus(s)}
                className={clsx(
                  "rounded-md px-3 py-1.5 text-sm font-medium capitalize transition",
                  status === s ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-600 hover:text-neutral-900"
                )}
              >
                {s === "draft" ? "Drafts" : s} <span className="ml-1 text-xs tabular-nums text-neutral-400">{counts[s]}</span>
              </button>
            ))}
          </div>

          <label className="relative md:ml-auto md:w-72">
            <span className="sr-only">Search articles</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, tag, category"
              className="w-full rounded-lg border border-neutral-300 bg-white py-2 pl-9 pr-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            />
          </label>

          <Link
            href="/admin/news/create"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-700"
          >
            <Plus className="h-4 w-4" /> New article
          </Link>
        </div>

        {loading ? (
          <div className="divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200 bg-white">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="flex animate-pulse items-center gap-4 p-4">
                <div className="h-14 w-24 rounded-md bg-neutral-200" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-1/2 rounded bg-neutral-200" />
                  <div className="h-3 w-1/3 rounded bg-neutral-100" />
                </div>
              </div>
            ))}
          </div>
        ) : news.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-300 bg-white py-16 text-center">
            <FileText className="mx-auto mb-3 h-8 w-8 text-neutral-400" />
            <h3 className="text-base font-semibold text-neutral-900">No articles yet</h3>
            <p className="mb-5 mt-1 text-sm text-neutral-500">Write your first post for the Phoenix blog.</p>
            <Link href="/admin/news/create" className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700">
              <Plus className="h-4 w-4" /> New article
            </Link>
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-300 bg-white py-12 text-center text-sm text-neutral-500">
            No articles match your filters.
          </div>
        ) : (
          <ul className="divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200 bg-white">
            {visible.map((item) => {
              const busy = busyId === item.id;
              return (
                <li key={item.id} className="group flex items-center gap-4 p-3 transition-colors hover:bg-neutral-50 md:p-4">
                  <Link href={`/admin/news/${item.id}`} className="relative hidden h-14 w-24 shrink-0 overflow-hidden rounded-md bg-neutral-100 sm:block">
                    {item.imageUrl && !item.imageUrl.includes("placehold.co") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                    ) : (
                      <span className="flex h-full items-center justify-center text-neutral-300"><ImageIcon className="h-5 w-5" /></span>
                    )}
                  </Link>

                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/news/${item.id}`} className="block truncate font-semibold text-neutral-900 hover:text-orange-600">
                      {item.title || "Untitled"}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500">
                      <span className={clsx("rounded px-1.5 py-0.5 font-semibold", item.isPublished ? "bg-green-100 text-green-800" : "bg-neutral-200 text-neutral-700")}>
                        {item.isPublished ? "Published" : "Draft"}
                      </span>
                      <span>{item.category || "General"}</span>
                      <span aria-hidden>·</span>
                      <span>{formatPostDate(item.publishedAt)}</span>
                      <span aria-hidden className="hidden md:inline">·</span>
                      <span className="hidden md:inline">{NewsService.calculateReadTime(item.content || "")}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => togglePublished(item)}
                      disabled={busy}
                      className={clsx(
                        "hidden rounded-md px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 md:inline-flex",
                        item.isPublished ? "text-neutral-600 hover:bg-neutral-200" : "text-orange-700 hover:bg-orange-100"
                      )}
                    >
                      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : item.isPublished ? "Unpublish" : "Publish"}
                    </button>
                    <button onClick={() => setPreview(item)} title="Preview" aria-label="Preview" className="rounded-md p-2 text-neutral-500 hover:bg-neutral-200 hover:text-neutral-900">
                      <Eye className="h-4 w-4" />
                    </button>
                    {item.isPublished && (
                      <a href={postUrl(item.slug)} target="_blank" rel="noopener noreferrer" title="View live" aria-label="View live" className="rounded-md p-2 text-neutral-500 hover:bg-neutral-200 hover:text-neutral-900">
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                    <Link href={`/admin/news/${item.id}`} title="Edit" aria-label="Edit" className="rounded-md p-2 text-neutral-500 hover:bg-neutral-200 hover:text-neutral-900">
                      <Pencil className="h-4 w-4" />
                    </Link>
                    <button onClick={() => handleDelete(item)} disabled={busy} title="Delete" aria-label="Delete" className="rounded-md p-2 text-neutral-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      <NewsDetailView article={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
