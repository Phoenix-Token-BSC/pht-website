import { db } from "@/lib/firebase/client";
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
} from "firebase/firestore";
import { readingMinutes, slugify } from "@/lib/blog/shared";

export interface NewsArticle {
  id: string;
  title: string;
  excerpt: string;
  content: string; // Markdown
  imageUrl?: string;
  category?: string;
  slug: string; // URL friendly identifier
  tags: string[];
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
    keywords?: string[];
  };
  author: {
    email: string;
    name?: string;
    photoURL?: string;
  };
  isPublished: boolean;
  publishedAt: number; // ms — set when first published
  createdAt: number;
  updatedAt?: number;
}

export type NewsInput = Omit<NewsArticle, "id" | "createdAt" | "publishedAt" | "updatedAt">;

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/** Strip undefined values — Firestore rejects them. */
function clean<T extends Record<string, unknown>>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

/**
 * Client-side (admin) access to the `news` collection.
 * Public pages read through src/lib/blog/queries.ts (server, cached) instead.
 */
export class NewsService {
  private static collectionName = "news";

  static calculateReadTime(content: string): string {
    return `${readingMinutes(content)} min read`;
  }

  static async getAll(): Promise<NewsArticle[]> {
    const q = query(collection(db, NewsService.collectionName), orderBy("publishedAt", "desc"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ ...(d.data() as NewsArticle), id: d.id, slug: d.data().slug || d.id }));
  }

  /** Published articles, newest first. Pass `max` to fetch only what you render. */
  static async getPublished(max?: number): Promise<NewsArticle[]> {
    const constraints = [where("isPublished", "==", true), orderBy("publishedAt", "desc")];
    const q = query(collection(db, NewsService.collectionName), ...constraints, ...(max ? [limit(max)] : []));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ ...(d.data() as NewsArticle), id: d.id, slug: d.data().slug || d.id }));
  }

  static async getById(id: string): Promise<NewsArticle | null> {
    const snap = await getDoc(doc(db, NewsService.collectionName, id));
    if (!snap.exists()) return null;
    const data = snap.data() as NewsArticle;
    return { ...data, id: snap.id, slug: data.slug || snap.id, tags: data.tags || [] };
  }

  /** True if another article already uses this slug. */
  static async isSlugTaken(slug: string, excludeId?: string): Promise<boolean> {
    const q = query(collection(db, NewsService.collectionName), where("slug", "==", slug), limit(2));
    const snap = await getDocs(q);
    return snap.docs.some((d) => d.id !== excludeId);
  }

  static async create(article: NewsInput): Promise<string> {
    const now = Date.now();
    const docRef = await addDoc(
      collection(db, NewsService.collectionName),
      clean({
        ...article,
        category: article.category || "General",
        slug: article.slug || slugify(article.title),
        tags: article.tags || [],
        seo: article.seo || {},
        createdAt: now,
        updatedAt: now,
        publishedAt: now,
      })
    );
    await NewsService.revalidate([article.slug]);
    return docRef.id;
  }

  /**
   * Update an article. When a draft is published for the first time, its
   * publish date moves to "now" so it appears at the top of the blog.
   */
  static async update(id: string, data: Partial<NewsArticle>, previous?: NewsArticle) {
    // Never write the doc id or creation time back into the document.
    const { id: _ignoredId, createdAt: _ignoredCreatedAt, ...rest } = data;
    void _ignoredId;
    void _ignoredCreatedAt;
    const patch: Partial<NewsArticle> = { ...rest, updatedAt: Date.now() };
    if (previous && !previous.isPublished && data.isPublished) {
      patch.publishedAt = Date.now();
    }
    await updateDoc(doc(db, NewsService.collectionName, id), clean(patch));
    await NewsService.revalidate([data.slug, previous?.slug].filter(Boolean) as string[]);
  }

  static async setPublished(article: NewsArticle, isPublished: boolean) {
    await NewsService.update(article.id, { isPublished, slug: article.slug }, article);
  }

  static async delete(id: string, slug?: string) {
    await deleteDoc(doc(db, NewsService.collectionName, id));
    await NewsService.revalidate(slug ? [slug] : []);
  }

  /** Ask the server to refresh cached public blog pages. Never throws. */
  static async revalidate(slugs: string[] = []) {
    try {
      await fetch("/api/revalidate-blog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slugs }),
      });
    } catch (error) {
      console.warn("Blog revalidation request failed; pages will refresh within an hour.", error);
    }
  }

  static async uploadImage(file: File): Promise<string> {
    const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    if (!cloud) throw new Error("Missing Cloudinary configuration");
    if (!file.type.startsWith("image/")) throw new Error("Only image files can be uploaded");
    if (file.size > MAX_IMAGE_BYTES) throw new Error("Image must be under 10 MB");

    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET || "unsigned_preset");

    const response = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, {
      method: "POST",
      body: formData,
    });
    if (!response.ok) throw new Error(`Cloudinary error: ${response.statusText}`);
    const data = await response.json();
    return data.secure_url as string;
  }

  /** Cloudinary delivery URL with automatic format/quality and a max width. */
  static optimizedImageUrl(url: string, width = 1600): string {
    return url.includes("res.cloudinary.com") && url.includes("/upload/") && !url.includes("/upload/f_auto")
      ? url.replace("/upload/", `/upload/f_auto,q_auto,c_limit,w_${width}/`)
      : url;
  }
}
