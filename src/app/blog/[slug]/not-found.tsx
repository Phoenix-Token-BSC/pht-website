import Link from "next/link";

export default function PostNotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#250000] px-4 text-center text-white">
      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-orange-500">404</p>
        <h1 className="mb-3 text-4xl font-bold md:text-5xl">Article not found</h1>
        <p className="mb-8 text-neutral-400">It may have been moved, unpublished, or never existed.</p>
        <Link href="/blog" className="rounded-full bg-orange-500 px-6 py-2.5 text-sm font-bold text-black hover:bg-orange-400">
          Browse all articles
        </Link>
      </div>
    </div>
  );
}
