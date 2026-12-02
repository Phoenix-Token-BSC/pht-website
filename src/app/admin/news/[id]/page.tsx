"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import toast from "react-hot-toast";

import { NewsForm } from "@/components/admin/NewsForm";
import { NewsService, NewsArticle } from "@/services/news.service";

export default function EditNewsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [article, setArticle] = useState<NewsArticle | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    NewsService.getById(id)
      .then((data) => {
        if (cancelled) return;
        if (!data) {
          toast.error("Article not found");
          router.replace("/admin/news");
          return;
        }
        setArticle(data);
      })
      .catch(() => toast.error("Failed to load article"));
    return () => {
      cancelled = true;
    };
  }, [id, router]);

  if (!article) {
    return (
      <div className="animate-pulse p-6" aria-busy aria-label="Loading article">
        <div className="mb-6 h-10 w-full rounded-lg bg-neutral-200" />
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-4">
            <div className="h-10 w-2/3 rounded bg-neutral-200" />
            <div className="h-16 rounded-lg bg-neutral-200" />
            <div className="h-[480px] rounded-xl bg-neutral-200" />
          </div>
          <div className="space-y-4">
            <div className="h-48 rounded-xl bg-neutral-200" />
            <div className="h-40 rounded-xl bg-neutral-200" />
          </div>
        </div>
      </div>
    );
  }

  // key forces a fresh form when navigating between articles.
  return <NewsForm key={article.id} initialData={article} />;
}
