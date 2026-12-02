"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { clsx } from "clsx";
import { Search, X } from "lucide-react";
import type { BlogPostSummary } from "@/lib/blog/shared";
import { PostCard } from "./PostCard";

const PAGE_SIZE = 9;
const ALL = "All";

function normalize(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
}

export function BlogExplorer({ posts }: { posts: BlogPostSummary[] }) {
  const [category, setCategory] = useState(ALL);
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const deferredQuery = useDeferredValue(query);
  const inputRef = useRef<HTMLInputElement>(null);

  // Categories come from the posts themselves, so filters can never be empty.
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of posts) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    return [[ALL, posts.length] as const, ...[...counts].sort((a, b) => b[1] - a[1])];
  }, [posts]);

  // Pre-compute a search index once.
  const index = useMemo(
    () => posts.map((p) => normalize([p.title, p.excerpt, p.category, ...p.tags].join(" "))),
    [posts]
  );

  const filtered = useMemo(() => {
    const terms = normalize(deferredQuery).split(/\s+/).filter(Boolean);
    return posts.filter(
      (p, i) =>
        (category === ALL || p.category === category) &&
        terms.every((t) => index[i].includes(t))
    );
  }, [posts, index, category, deferredQuery]);

  // Restore filters from the URL on first load (shareable filtered views).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const c = params.get("category");
    const q = params.get("q");
    if (c && posts.some((p) => p.category === c)) setCategory(c);
    if (q) setQuery(q);
  }, [posts]);

  // Keep the URL in sync without a navigation/round-trip.
  useEffect(() => {
    const params = new URLSearchParams();
    if (category !== ALL) params.set("category", category);
    if (deferredQuery.trim()) params.set("q", deferredQuery.trim());
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [category, deferredQuery]);

  // "/" focuses search, like most docs/blog sites.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) && !target.isContentEditable) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => setVisible(PAGE_SIZE), [category, deferredQuery]);

  const reset = () => {
    setCategory(ALL);
    setQuery("");
  };

  return (
    <section aria-label="All articles">
      <div className="mb-8 border-b border-white/[0.06] pb-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] md:flex-wrap md:overflow-visible md:pb-0" role="tablist" aria-label="Filter by category">
            {categories.map(([name, count]) => {
              const active = category === name;
              return (
                <button
                  key={name}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(name)}
                  className={clsx(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500",
                    active
                      ? "border-orange-500 bg-orange-500 text-black"
                      : "border-white/10 text-neutral-300 hover:border-orange-500/60 hover:text-white"
                  )}
                >
                  {name}
                  <span className={clsx("text-xs tabular-nums", active ? "text-black/60" : "text-neutral-500")}>{count}</span>
                </button>
              );
            })}
          </div>

          <label className="relative block w-full md:w-72">
            <span className="sr-only">Search articles</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search articles"
              className="w-full rounded-full border border-white/10 bg-black/30 py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-neutral-500 transition-colors focus:border-orange-500 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-neutral-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-3.5 top-1/2 hidden -translate-y-1/2 rounded border border-white/10 px-1.5 text-[10px] font-medium text-neutral-500 md:block">/</kbd>
            )}
          </label>
        </div>
      </div>

      <p className="mb-5 text-sm text-neutral-500" aria-live="polite">
        {filtered.length === posts.length
          ? `${posts.length} article${posts.length === 1 ? "" : "s"}`
          : `${filtered.length} of ${posts.length} articles`}
      </p>

      {filtered.length > 0 ? (
        <>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.slice(0, visible).map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
          {visible < filtered.length && (
            <div className="mt-12 flex justify-center">
              <button
                onClick={() => setVisible((v) => v + PAGE_SIZE)}
                className="rounded-full border border-white/15 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:border-orange-500 hover:text-orange-400"
              >
                Load more · {filtered.length - visible} left
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="rounded-3xl border border-dashed border-white/10 px-6 py-20 text-center">
          <Search className="mx-auto mb-4 h-8 w-8 text-neutral-600" />
          <h3 className="mb-1 text-lg font-bold text-white">No matching articles</h3>
          <p className="mb-6 text-sm text-neutral-400">Try a different search term or category.</p>
          <button onClick={reset} className="rounded-full bg-orange-500 px-5 py-2 text-sm font-bold text-black hover:bg-orange-400">
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}
