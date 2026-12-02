import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { getAdminEmail } from "@/lib/auth/verify-admin";
import { BLOG_CACHE_TAG } from "@/lib/blog/shared";

/**
 * POST /api/revalidate-blog  { slugs?: string[] }
 *
 * Called by the admin editor after create/update/delete so the cached,
 * statically rendered blog pages reflect changes immediately.
 */
export async function POST(request: Request) {
  if (!(await getAdminEmail())) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const slugs: string[] = Array.isArray(body?.slugs)
    ? body.slugs.filter((s: unknown): s is string => typeof s === "string" && s.length > 0)
    : [];

  revalidateTag(BLOG_CACHE_TAG, { expire: 0 });
  revalidatePath("/blog");
  for (const slug of slugs) revalidatePath(`/blog/${slug}`);

  return NextResponse.json({ ok: true });
}
