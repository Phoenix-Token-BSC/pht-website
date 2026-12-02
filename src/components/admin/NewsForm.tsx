"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import toast from "react-hot-toast";
import {
  ArrowLeft, Bold, Code, Columns2, ExternalLink, Eye, Heading2, Heading3, Image as ImageIcon,
  Italic, Link as LinkIcon, List, ListOrdered, Loader2, Minus, PenLine, Quote, RotateCcw,
  Table, Trash2, Upload, X,
} from "lucide-react";

import { NewsArticle, NewsService } from "@/services/news.service";
import { useAuth } from "@/context/AuthContext";
import { BLOG_CATEGORIES, countWords, readingMinutes, slugify, postUrl } from "@/lib/blog/shared";
import { Markdown } from "@/components/blog/Markdown";

interface FormValues {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  imageUrl: string;
  tags: string[];
  seo: { metaTitle: string; metaDescription: string };
}

type ViewMode = "write" | "split" | "preview";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function toFormValues(a?: NewsArticle): FormValues {
  return {
    title: a?.title ?? "",
    slug: a?.slug ?? "",
    excerpt: a?.excerpt ?? "",
    content: a?.content ?? "",
    category: a?.category ?? "General",
    imageUrl: a?.imageUrl && !a.imageUrl.includes("placehold.co") ? a.imageUrl : "",
    tags: a?.tags ?? [],
    seo: { metaTitle: a?.seo?.metaTitle ?? "", metaDescription: a?.seo?.metaDescription ?? "" },
  };
}

function Counter({ value, max }: { value: number; max: number }) {
  return (
    <span className={clsx("text-[11px] tabular-nums", value > max ? "text-red-500 font-semibold" : "text-neutral-400")}>
      {value}/{max}
    </span>
  );
}

function Panel({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

const inputCls =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 transition focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20";

export function NewsForm({ initialData }: { initialData?: NewsArticle }) {
  const router = useRouter();
  const { user } = useAuth();
  const [saved, setSaved] = useState<NewsArticle | undefined>(initialData);
  const [saving, setSaving] = useState<"draft" | "publish" | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [inlineUploads, setInlineUploads] = useState(0);
  const [view, setView] = useState<ViewMode>("split");
  const [slugTouched, setSlugTouched] = useState(Boolean(initialData?.slug));
  const [slugError, setSlugError] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState("");
  const [restorable, setRestorable] = useState<{ values: FormValues; at: number } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const inlineInputRef = useRef<HTMLInputElement>(null);

  const draftKey = `pht:news-draft:${saved?.id ?? "new"}`;

  const {
    register, handleSubmit, watch, setValue, getValues, reset,
    formState: { errors, isDirty },
  } = useForm<FormValues>({ defaultValues: toFormValues(initialData) });

  const values = watch();
  const words = useMemo(() => countWords(values.content), [values.content]);
  const isPublished = Boolean(saved?.isPublished);

  // Default to single-pane editing on small screens.
  useEffect(() => {
    if (window.innerWidth < 1280) setView("write");
  }, []);

  /* ---------- local autosave & restore ---------- */
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const stored = JSON.parse(raw) as { values: FormValues; at: number };
      if (stored.at > (initialData?.updatedAt ?? initialData?.createdAt ?? 0)) setRestorable(stored);
      else localStorage.removeItem(draftKey);
    } catch {
      /* storage unavailable */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isDirty) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ values: getValues(), at: Date.now() }));
      } catch {
        /* storage unavailable */
      }
    }, 800);
    return () => clearTimeout(t);
  }, [values, isDirty, draftKey, getValues]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const restoreDraft = () => {
    if (!restorable) return;
    reset(toFormValues(saved), { keepDefaultValues: false });
    Object.entries(restorable.values).forEach(([k, v]) =>
      setValue(k as keyof FormValues, v as never, { shouldDirty: true })
    );
    setSlugTouched(true);
    setRestorable(null);
    toast.success("Unsaved changes restored");
  };

  const discardDraft = () => {
    try {
      localStorage.removeItem(draftKey);
    } catch {}
    setRestorable(null);
  };

  /* ---------- title / slug ---------- */
  const titleReg = register("title", { required: "Title is required" });
  const onTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    titleReg.onChange(e);
    if (!slugTouched) setValue("slug", slugify(e.target.value), { shouldDirty: true });
  };

  const checkSlug = useCallback(
    async (slug: string): Promise<boolean> => {
      if (!SLUG_PATTERN.test(slug)) {
        setSlugError("Use lowercase letters, numbers and single hyphens");
        return false;
      }
      try {
        if (await NewsService.isSlugTaken(slug, saved?.id)) {
          setSlugError("Another article already uses this URL");
          return false;
        }
      } catch {
        /* network issue — don't block saving */
      }
      setSlugError(null);
      return true;
    },
    [saved?.id]
  );

  /* ---------- markdown editing helpers ---------- */
  const contentReg = register("content", { required: "Content is required" });

  const applyEdit = (next: string, selStart: number, selEnd: number) => {
    setValue("content", next, { shouldDirty: true });
    requestAnimationFrame(() => {
      const ta = textareaRef.current;
      if (!ta) return;
      ta.focus();
      ta.setSelectionRange(selStart, selEnd);
    });
  };

  const wrap = (before: string, after = before, placeholder = "text") => {
    const ta = textareaRef.current;
    if (!ta) return;
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const selected = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + selected + after + value.slice(e);
    applyEdit(next, s + before.length, s + before.length + selected.length);
  };

  const prefixLines = (prefix: string | ((i: number) => string)) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const lineStart = value.lastIndexOf("\n", s - 1) + 1;
    const lineEnd = value.indexOf("\n", e) === -1 ? value.length : value.indexOf("\n", e);
    const block = value
      .slice(lineStart, lineEnd)
      .split("\n")
      .map((line, i) => (typeof prefix === "function" ? prefix(i) : prefix) + line.replace(/^(#{1,6}\s|>\s|-\s|\d+\.\s)/, ""))
      .join("\n");
    const next = value.slice(0, lineStart) + block + value.slice(lineEnd);
    applyEdit(next, lineStart + block.length, lineStart + block.length);
  };

  const insertBlock = (text: string) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const { selectionStart: s, value } = ta;
    const pad = s > 0 && value[s - 1] !== "\n" ? "\n\n" : "";
    const next = value.slice(0, s) + pad + text + "\n" + value.slice(s);
    const caret = s + pad.length + text.length + 1;
    applyEdit(next, caret, caret);
  };

  const insertLink = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const label = value.slice(s, e) || "link text";
    const next = `${value.slice(0, s)}[${label}](https://)${value.slice(e)}`;
    const urlStart = s + label.length + 3;
    applyEdit(next, urlStart, urlStart + 8);
  };

  /* ---------- inline image upload (toolbar, paste, drop) ---------- */
  const uploadInline = async (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith("image/"));
    for (const file of images) {
      const token = `![Uploading ${file.name}…]()`;
      insertBlock(token);
      setInlineUploads((n) => n + 1);
      try {
        const url = NewsService.optimizedImageUrl(await NewsService.uploadImage(file));
        const alt = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
        setValue("content", getValues("content").replace(token, `![${alt}](${url})`), { shouldDirty: true });
      } catch (err) {
        setValue("content", getValues("content").replace(token + "\n", "").replace(token, ""), { shouldDirty: true });
        toast.error(err instanceof Error ? err.message : "Image upload failed");
      } finally {
        setInlineUploads((n) => n - 1);
      }
    }
  };

  const onEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const mod = e.metaKey || e.ctrlKey;
    if (!mod) return;
    const key = e.key.toLowerCase();
    if (key === "b") { e.preventDefault(); wrap("**", "**", "bold"); }
    else if (key === "i") { e.preventDefault(); wrap("*", "*", "italic"); }
    else if (key === "k") { e.preventDefault(); insertLink(); }
  };

  /* ---------- cover image ---------- */
  const onCoverSelected = async (file?: File) => {
    if (!file) return;
    setUploadingCover(true);
    try {
      const url = await NewsService.uploadImage(file);
      setValue("imageUrl", url, { shouldDirty: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Cover upload failed");
    } finally {
      setUploadingCover(false);
      if (coverInputRef.current) coverInputRef.current.value = "";
    }
  };

  /* ---------- tags ---------- */
  const addTags = (raw: string) => {
    const incoming = raw.split(",").map((t) => t.trim().toLowerCase().replace(/^#/, "")).filter(Boolean);
    if (!incoming.length) return;
    const next = Array.from(new Set([...getValues("tags"), ...incoming])).slice(0, 12);
    setValue("tags", next, { shouldDirty: true });
    setTagInput("");
  };
  const removeTag = (tag: string) =>
    setValue("tags", getValues("tags").filter((t) => t !== tag), { shouldDirty: true });

  /* ---------- save ---------- */
  const save = (publish: boolean) =>
    handleSubmit(async (data) => {
      if (!user) {
        toast.error("You are signed out. Please sign in again.");
        return;
      }
      if (inlineUploads > 0 || uploadingCover) {
        toast.error("Wait for image uploads to finish");
        return;
      }
      const slug = slugify(data.slug || data.title);
      setValue("slug", slug);
      if (!(await checkSlug(slug))) {
        toast.error("Fix the URL slug before saving");
        return;
      }

      setSaving(publish ? "publish" : "draft");
      const payload = {
        title: data.title.trim(),
        slug,
        excerpt: data.excerpt.trim(),
        content: data.content,
        category: data.category,
        imageUrl: data.imageUrl || undefined,
        tags: data.tags,
        seo: {
          metaTitle: data.seo.metaTitle.trim() || undefined,
          metaDescription: data.seo.metaDescription.trim() || undefined,
        },
        isPublished: publish,
      };

      try {
        let next: NewsArticle;
        if (saved?.id) {
          await NewsService.update(saved.id, payload, saved);
          next = { ...saved, ...payload, updatedAt: Date.now() };
          if (!saved.isPublished && publish) next.publishedAt = Date.now();
        } else {
          const author = {
            email: user.email!,
            name: user.displayName || "Admin",
            photoURL: user.photoURL || undefined,
          };
          const id = await NewsService.create({ ...payload, author });
          const now = Date.now();
          next = { ...payload, id, author, tags: payload.tags, createdAt: now, publishedAt: now, updatedAt: now };
          router.replace(`/admin/news/${id}`);
        }
        try {
          localStorage.removeItem(draftKey);
          localStorage.removeItem(`pht:news-draft:${next.id}`);
        } catch {}
        setSaved(next);
        reset({ ...data, slug });
        setSlugTouched(true);
        toast.success(
          publish ? (saved?.isPublished ? "Changes are live" : "Article published") : "Draft saved"
        );
      } catch (err) {
        console.error(err);
        toast.error("Failed to save article");
      } finally {
        setSaving(null);
      }
    })();

  // ⌘/Ctrl+S saves (keeps current publish state).
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveRef.current(isPublished);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isPublished]);

  const onDelete = async () => {
    if (!saved?.id || !confirm(`Delete "${saved.title}"? This cannot be undone.`)) return;
    try {
      await NewsService.delete(saved.id, saved.slug);
      try { localStorage.removeItem(draftKey); } catch {}
      reset(getValues());
      toast.success("Article deleted");
      router.push("/admin/news");
    } catch {
      toast.error("Failed to delete article");
    }
  };

  const tools: { icon: typeof Bold; label: string; run: () => void }[][] = [
    [
      { icon: Bold, label: "Bold (⌘B)", run: () => wrap("**", "**", "bold") },
      { icon: Italic, label: "Italic (⌘I)", run: () => wrap("*", "*", "italic") },
      { icon: Code, label: "Inline code", run: () => wrap("`", "`", "code") },
    ],
    [
      { icon: Heading2, label: "Heading", run: () => prefixLines("## ") },
      { icon: Heading3, label: "Subheading", run: () => prefixLines("### ") },
      { icon: Quote, label: "Quote", run: () => prefixLines("> ") },
      { icon: List, label: "Bulleted list", run: () => prefixLines("- ") },
      { icon: ListOrdered, label: "Numbered list", run: () => prefixLines((i) => `${i + 1}. `) },
    ],
    [
      { icon: LinkIcon, label: "Link (⌘K)", run: insertLink },
      { icon: ImageIcon, label: "Upload image", run: () => inlineInputRef.current?.click() },
      { icon: Table, label: "Table", run: () => insertBlock("| Column | Column |\n| --- | --- |\n| Value | Value |") },
      { icon: Minus, label: "Divider", run: () => insertBlock("---") },
      { icon: Code, label: "Code block", run: () => insertBlock("```\ncode\n```") },
    ],
  ];

  const seoTitle = values.seo.metaTitle || values.title || "Article title";
  const seoDesc = values.seo.metaDescription || values.excerpt || "Article description will appear here.";

  const status = isDirty
    ? { label: "Unsaved changes", cls: "bg-amber-100 text-amber-800" }
    : isPublished
      ? { label: "Published", cls: "bg-green-100 text-green-800" }
      : saved
        ? { label: "Draft", cls: "bg-neutral-200 text-neutral-700" }
        : { label: "New", cls: "bg-neutral-200 text-neutral-700" };

  return (
    // Implicit submits (Enter in a field) save without changing publish state.
    <form onSubmit={(e) => { e.preventDefault(); void save(isPublished); }} className="flex min-h-full flex-col">
      {/* Top bar */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-neutral-200 bg-white/90 px-4 py-3 backdrop-blur md:px-6">
        <Link href="/admin/news" className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900" aria-label="Back to articles">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-neutral-900">{values.title || "Untitled article"}</p>
          <div className="flex items-center gap-2 text-xs text-neutral-500">
            <span className={clsx("rounded px-1.5 py-0.5 font-semibold", status.cls)}>{status.label}</span>
            <span className="hidden sm:inline">{words.toLocaleString()} words · {readingMinutes(values.content)} min read</span>
          </div>
        </div>

        {isPublished && saved && (
          <a href={postUrl(saved.slug)} target="_blank" rel="noopener noreferrer" className="hidden items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-100 sm:inline-flex">
            <ExternalLink className="h-4 w-4" /> View live
          </a>
        )}
        <button
          type="button"
          onClick={() => void save(false)}
          disabled={!!saving}
          className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
        >
          {saving === "draft" && <Loader2 className="h-4 w-4 animate-spin" />}
          {isPublished ? "Unpublish" : "Save draft"}
        </button>
        <button
          type="button"
          onClick={() => void save(true)}
          disabled={!!saving}
          className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-orange-700 disabled:opacity-50"
          title="⌘S"
        >
          {saving === "publish" && <Loader2 className="h-4 w-4 animate-spin" />}
          {isPublished ? "Update" : "Publish"}
        </button>
      </div>

      {restorable && (
        <div className="mx-4 mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 md:mx-6">
          <RotateCcw className="h-4 w-4 shrink-0" />
          <span className="flex-1">You have unsaved changes from {new Date(restorable.at).toLocaleString()}.</span>
          <button type="button" onClick={restoreDraft} className="font-semibold underline underline-offset-2">Restore</button>
          <button type="button" onClick={discardDraft} className="text-amber-700 hover:text-amber-900">Discard</button>
        </div>
      )}

      <div className="grid flex-1 grid-cols-1 gap-6 p-4 md:p-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        {/* Main column */}
        <div className="min-w-0 space-y-4">
          <div>
            <input
              {...titleReg}
              onChange={onTitleChange}
              placeholder="Article title"
              className="w-full border-0 bg-transparent px-0 text-3xl font-bold tracking-tight text-neutral-900 placeholder:text-neutral-300 focus:outline-none focus:ring-0 md:text-4xl"
            />
            {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title.message}</p>}
            <div className="mt-2 flex items-center gap-1 text-sm text-neutral-500">
              <span className="shrink-0 font-mono text-xs">/blog/</span>
              <input
                {...register("slug", { required: true })}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlugError(null);
                  setValue("slug", e.target.value.toLowerCase().replace(/\s+/g, "-"), { shouldDirty: true });
                }}
                onBlur={(e) => e.target.value && void checkSlug(e.target.value)}
                placeholder="article-url"
                className={clsx(
                  "min-w-0 flex-1 rounded border bg-transparent px-1.5 py-0.5 font-mono text-xs text-neutral-700 focus:outline-none focus:ring-2 focus:ring-orange-500/20",
                  slugError ? "border-red-400" : "border-transparent hover:border-neutral-300 focus:border-orange-500"
                )}
              />
              {slugTouched && (
                <button type="button" onClick={() => { setSlugTouched(false); setSlugError(null); setValue("slug", slugify(values.title), { shouldDirty: true }); }} className="shrink-0 text-xs text-neutral-400 hover:text-orange-600">
                  Reset
                </button>
              )}
            </div>
            {slugError && <p className="mt-1 text-xs text-red-600">{slugError}</p>}
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="excerpt" className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Excerpt</label>
              <Counter value={values.excerpt.length} max={200} />
            </div>
            <textarea
              id="excerpt"
              {...register("excerpt", { required: "Excerpt is required" })}
              rows={2}
              className={inputCls}
              placeholder="One or two sentences shown on cards and under the title."
            />
            {errors.excerpt && <p className="mt-1 text-xs text-red-600">{errors.excerpt.message}</p>}
          </div>

          {/* Editor */}
          <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-neutral-50 px-2 py-1.5">
              <div className="flex flex-wrap items-center">
                {tools.map((group, gi) => (
                  <div key={gi} className="flex items-center border-r border-neutral-200 px-1 last:border-0">
                    {group.map(({ icon: Icon, label, run }) => (
                      <button
                        key={label}
                        type="button"
                        title={label}
                        aria-label={label}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => { if (view === "preview") setView("write"); run(); }}
                        className="rounded p-1.5 text-neutral-600 hover:bg-neutral-200 hover:text-neutral-900"
                      >
                        <Icon className="h-4 w-4" />
                      </button>
                    ))}
                  </div>
                ))}
                {inlineUploads > 0 && (
                  <span className="ml-2 inline-flex items-center gap-1 text-xs text-orange-600">
                    <Loader2 className="h-3 w-3 animate-spin" /> Uploading…
                  </span>
                )}
              </div>
              <div className="flex rounded-lg bg-neutral-200/70 p-0.5" role="tablist" aria-label="Editor view">
                {([
                  ["write", PenLine, "Write"],
                  ["split", Columns2, "Split"],
                  ["preview", Eye, "Preview"],
                ] as const).map(([mode, Icon, label]) => (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={view === mode}
                    onClick={() => setView(mode)}
                    className={clsx(
                      "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition",
                      view === mode ? "bg-white text-orange-600 shadow-sm" : "text-neutral-600 hover:text-neutral-900",
                      mode === "split" && "hidden xl:inline-flex"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" /> {label}
                  </button>
                ))}
              </div>
            </div>

            <div className={clsx("grid min-h-[560px]", view === "split" && "xl:grid-cols-2 xl:divide-x xl:divide-neutral-200")}>
              <div className={clsx("relative", view === "preview" && "hidden")}>
                <textarea
                  {...contentReg}
                  ref={(el) => { contentReg.ref(el); textareaRef.current = el; }}
                  onKeyDown={onEditorKeyDown}
                  onPaste={(e) => {
                    const files = Array.from(e.clipboardData.files);
                    if (files.some((f) => f.type.startsWith("image/"))) { e.preventDefault(); void uploadInline(files); }
                  }}
                  onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDragOver(true); } }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    setDragOver(false);
                    if (e.dataTransfer.files.length) { e.preventDefault(); void uploadInline(Array.from(e.dataTransfer.files)); }
                  }}
                  spellCheck
                  placeholder={"Start writing…\n\nUse ## for section headings. Paste or drop images to upload them."}
                  className="absolute inset-0 h-full w-full resize-none bg-transparent p-5 font-mono text-[13.5px] leading-7 text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
                />
                {dragOver && (
                  <div className="pointer-events-none absolute inset-2 flex items-center justify-center rounded-lg border-2 border-dashed border-orange-400 bg-orange-50/80 text-sm font-medium text-orange-700">
                    Drop image to upload
                  </div>
                )}
              </div>
              <div className={clsx("max-h-[75vh] overflow-y-auto p-6 md:p-8", view === "write" && "hidden", view === "split" && "hidden xl:block")}>
                {values.content.trim() ? (
                  <Markdown variant="light">{values.content}</Markdown>
                ) : (
                  <p className="text-sm italic text-neutral-400">Nothing to preview yet.</p>
                )}
              </div>
            </div>
            {errors.content && <p className="border-t border-neutral-200 px-4 py-2 text-xs text-red-600">{errors.content.message}</p>}
          </div>
          <input ref={inlineInputRef} type="file" accept="image/*" multiple hidden onChange={(e) => { void uploadInline(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
        </div>

        {/* Sidebar */}
        <aside className="space-y-4">
          <Panel
            title="Cover image"
            action={values.imageUrl ? (
              <button type="button" onClick={() => setValue("imageUrl", "", { shouldDirty: true })} className="text-xs text-neutral-400 hover:text-red-600">Remove</button>
            ) : null}
          >
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); void onCoverSelected(e.dataTransfer.files[0]); }}
              className="group relative block aspect-[16/9] w-full overflow-hidden rounded-lg border-2 border-dashed border-neutral-300 bg-neutral-50 text-neutral-400 transition hover:border-orange-400"
            >
              {values.imageUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={values.imageUrl} alt="" className="h-full w-full object-cover" />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-sm font-medium text-white opacity-0 transition group-hover:opacity-100">Replace image</span>
                </>
              ) : (
                <span className="flex h-full flex-col items-center justify-center gap-1 text-xs">
                  <Upload className="h-6 w-6" />
                  Click or drop an image
                  <span className="text-neutral-400">1200×630 recommended</span>
                </span>
              )}
              {uploadingCover && (
                <span className="absolute inset-0 flex items-center justify-center bg-white/80">
                  <Loader2 className="h-6 w-6 animate-spin text-orange-600" />
                </span>
              )}
            </button>
            <input ref={coverInputRef} type="file" accept="image/*" hidden onChange={(e) => void onCoverSelected(e.target.files?.[0])} />
          </Panel>

          <Panel title="Organize">
            <label className="mb-1 block text-xs font-medium text-neutral-600" htmlFor="category">Category</label>
            <select id="category" {...register("category")} className={clsx(inputCls, "mb-4")}>
              {BLOG_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              {!BLOG_CATEGORIES.includes(values.category as never) && values.category && (
                <option value={values.category}>{values.category}</option>
              )}
            </select>

            <label className="mb-1 block text-xs font-medium text-neutral-600" htmlFor="tags">Tags</label>
            <div className="flex flex-wrap gap-1.5 rounded-lg border border-neutral-300 p-2 focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/20">
              {values.tags.map((tag) => (
                <span key={tag} className="inline-flex items-center gap-1 rounded bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-700">
                  {tag}
                  <button type="button" onClick={() => removeTag(tag)} aria-label={`Remove ${tag}`} className="text-neutral-400 hover:text-red-600"><X className="h-3 w-3" /></button>
                </span>
              ))}
              <input
                id="tags"
                value={tagInput}
                onChange={(e) => (e.target.value.endsWith(",") ? addTags(e.target.value) : setTagInput(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") { e.preventDefault(); addTags(tagInput); }
                  else if (e.key === "Backspace" && !tagInput && values.tags.length) removeTag(values.tags[values.tags.length - 1]);
                }}
                onBlur={() => addTags(tagInput)}
                placeholder={values.tags.length ? "" : "Add tags, press Enter"}
                className="min-w-[80px] flex-1 border-0 bg-transparent p-0.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-0"
              />
            </div>
          </Panel>

          <Panel title="Search preview">
            <div className="mb-4 rounded-lg border border-neutral-200 p-3">
              <p className="truncate text-xs text-neutral-500">phoenixtoken.community › blog › {values.slug || "…"}</p>
              <p className="truncate text-base leading-snug text-[#1a0dab]">{seoTitle}</p>
              <p className="line-clamp-2 text-xs leading-relaxed text-neutral-600">{seoDesc}</p>
            </div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-medium text-neutral-600" htmlFor="metaTitle">Meta title</label>
              <Counter value={values.seo.metaTitle.length} max={60} />
            </div>
            <input id="metaTitle" {...register("seo.metaTitle")} className={clsx(inputCls, "mb-3")} placeholder="Defaults to the title" />
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-medium text-neutral-600" htmlFor="metaDescription">Meta description</label>
              <Counter value={values.seo.metaDescription.length} max={160} />
            </div>
            <textarea id="metaDescription" {...register("seo.metaDescription")} rows={3} className={inputCls} placeholder="Defaults to the excerpt" />
          </Panel>

          {saved && (
            <Panel title="Danger zone">
              <button type="button" onClick={onDelete} className="inline-flex items-center gap-2 text-sm font-medium text-red-600 hover:text-red-700">
                <Trash2 className="h-4 w-4" /> Delete article
              </button>
            </Panel>
          )}

          <p className="px-1 text-[11px] leading-relaxed text-neutral-400">
            Shortcuts: ⌘S save · ⌘B bold · ⌘I italic · ⌘K link. Changes are autosaved locally until you save.
          </p>
        </aside>
      </div>
    </form>
  );
}
