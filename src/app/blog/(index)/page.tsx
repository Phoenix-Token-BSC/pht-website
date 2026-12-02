import { getPublishedSummaries } from "@/lib/blog/queries";
import { BlogExplorer } from "@/components/blog/BlogExplorer";
import { FeaturedPost } from "@/components/blog/PostCard";

// Statically rendered and served from cache; admins trigger on-demand
// revalidation on save, and this is the fallback refresh interval.
export const revalidate = 3600;

export default async function BlogPage() {
  const posts = await getPublishedSummaries();
  const [featured, ...rest] = posts;

  return (
    <div className="min-h-screen bg-[#250000] text-white selection:bg-orange-500 selection:text-black">
      <main className="mx-auto max-w-7xl px-4 pb-24 pt-32 md:px-8 md:pt-36">
        <header className="mb-12 md:mb-16">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-orange-500">The Phoenix Journal</p>
          <h1 className="mb-4 text-5xl font-bold text-white md:text-7xl font-[family-name:var(--font-fuzzy-bubbles)]">
            Phoenix <span className="text-orange-500">Blog</span>
          </h1>
          <p className="max-w-2xl text-lg leading-relaxed text-neutral-300">
            Insights, updates, and stories from the Phoenix Token ecosystem.
          </p>
        </header>

        {posts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/10 px-6 py-24 text-center">
            <h2 className="mb-2 text-xl font-bold">No articles yet</h2>
            <p className="text-neutral-400">Check back soon for updates.</p>
          </div>
        ) : (
          <>
            {featured && (
              <section aria-label="Latest article" className="mb-16 md:mb-20">
                <FeaturedPost post={featured} />
              </section>
            )}
            {rest.length > 0 && <BlogExplorer posts={rest} />}
          </>
        )}
      </main>
    </div>
  );
}
