import type { ElementType, JSX } from "react";
import ReactMarkdown, { type Components, type ExtraProps } from "react-markdown";
import remarkGfm from "remark-gfm";
import { clsx } from "clsx";
import { headingId } from "@/lib/blog/shared";

type Variant = "dark" | "light";

/* ------------------------------------------------------------------ */
/* rehype plugin: stable, de-duplicated ids on h1–h3 (matches extractToc) */
/* ------------------------------------------------------------------ */

interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

const hastText = (n: HastNode): string =>
  n.type === "text" ? n.value ?? "" : (n.children ?? []).map(hastText).join("");

function rehypeHeadingIds() {
  return (tree: HastNode) => {
    const seen = new Map<string, number>();
    const visit = (n: HastNode) => {
      if (n.type === "element" && /^h[1-3]$/.test(n.tagName ?? "")) {
        const base = headingId(hastText(n));
        const count = seen.get(base) ?? 0;
        seen.set(base, count + 1);
        n.properties = { ...n.properties, id: count ? `${base}-${count}` : base };
      }
      n.children?.forEach(visit);
    };
    visit(tree);
  };
}

/* ------------------------------------------------------------------ */
/* Element styling                                                    */
/* ------------------------------------------------------------------ */

const palette = {
  dark: {
    h: "text-white scroll-mt-28",
    body: "text-neutral-200",
    strong: "text-white",
    link: "text-orange-400 underline decoration-orange-500/40 underline-offset-4 hover:decoration-orange-400",
    quote: "border-orange-500 bg-orange-500/[0.07] text-neutral-200",
    inlineCode: "bg-white/[0.08] text-orange-300 border-white/10",
    pre: "bg-black/60 border-white/10",
    border: "border-white/10",
    th: "bg-white/[0.04] text-white",
  },
  light: {
    h: "text-neutral-900 scroll-mt-6",
    body: "text-neutral-700",
    strong: "text-neutral-900",
    link: "text-orange-600 underline decoration-orange-300 underline-offset-4 hover:decoration-orange-600",
    quote: "border-orange-500 bg-orange-50 text-neutral-800",
    inlineCode: "bg-neutral-100 text-orange-700 border-neutral-200",
    pre: "bg-neutral-900 border-neutral-800 text-neutral-100",
    border: "border-neutral-200",
    th: "bg-neutral-50 text-neutral-900",
  },
} satisfies Record<Variant, Record<string, string>>;

type Tag = keyof JSX.IntrinsicElements;

/** Renders `as` with our classes merged with any class markdown supplied; drops the hast `node` prop. */
function el<T extends Tag>(tag: T, cls: string, as: Tag = tag) {
  function MdElement({ node, className, ...rest }: JSX.IntrinsicElements[T] & ExtraProps) {
    void node;
    const Comp = as as ElementType;
    return <Comp {...rest} className={clsx(cls, className)} />;
  }
  return MdElement;
}

function buildComponents(v: Variant): Components {
  const s = palette[v];
  return {
    // A post already has an <h1> (its title), so markdown h1 renders as h2.
    h1: el("h1", clsx(s.h, "mt-12 mb-5 text-3xl md:text-4xl font-bold leading-tight tracking-tight font-[family-name:var(--font-space-grotesk)]"), "h2"),
    h2: el("h2", clsx(s.h, "mt-12 mb-4 text-2xl md:text-3xl font-bold leading-snug tracking-tight")),
    h3: el("h3", clsx(s.h, "mt-9 mb-3 text-xl md:text-2xl font-bold leading-snug")),
    h4: el("h4", clsx(s.h, "mt-7 mb-2 text-lg font-bold")),
    p: el("p", clsx(s.body, "my-5 text-[1.075rem] leading-[1.8]")),
    ul: el("ul", clsx(s.body, "my-5 ml-6 list-disc space-y-2 marker:text-orange-500 [&.contains-task-list]:ml-0 [&.contains-task-list]:list-none")),
    ol: el("ol", clsx(s.body, "my-5 ml-6 list-decimal space-y-2 marker:text-orange-500 marker:font-semibold")),
    li: el("li", "pl-1.5 leading-[1.75]"),
    strong: el("strong", clsx(s.strong, "font-semibold")),
    blockquote: el("blockquote", clsx(s.quote, "my-8 border-l-4 rounded-r-xl px-6 py-1 italic [&>p]:my-3")),
    hr: el("hr", clsx(s.border, "my-12 border-t")),
    pre: el("pre", clsx(s.pre, "my-6 overflow-x-auto rounded-xl border p-5 text-sm leading-relaxed [&_code]:border-0 [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-inherit")),
    code: el("code", clsx(s.inlineCode, "rounded-md border px-1.5 py-0.5 font-mono text-[0.88em]")),
    th: el("th", clsx(s.th, s.border, "border-b px-4 py-3 font-semibold")),
    td: el("td", clsx(s.body, s.border, "border-b px-4 py-3 align-top")),
    input: el("input", "mr-2 align-middle accent-orange-500"),
    table: function MdTable({ node, ...rest }) {
      void node;
      return (
        <div className={clsx(s.border, "my-8 overflow-x-auto rounded-xl border")}>
          <table {...rest} className="w-full border-collapse text-left text-sm" />
        </div>
      );
    },
    a: function MdLink({ node, href = "", className, ...rest }) {
      void node;
      const external = /^https?:\/\//.test(href);
      return (
        <a
          {...rest}
          href={href}
          className={clsx(s.link, "font-medium transition-colors", className)}
          {...(external && { target: "_blank", rel: "noopener noreferrer" })}
        />
      );
    },
    img: function MdImage({ node, alt = "", className, ...rest }) {
      void node;
      return (
        // Markdown images can come from any host, so next/image isn't usable here.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          {...rest}
          alt={alt}
          loading="lazy"
          decoding="async"
          className={clsx(s.border, "my-8 w-full rounded-2xl border", className)}
        />
      );
    },
  };
}

// Built once per variant so React keeps component identity between renders
// (important for the live editor preview, which re-renders on every keystroke).
const COMPONENTS: Record<Variant, Components> = {
  dark: buildComponents("dark"),
  light: buildComponents("light"),
};
const REMARK_PLUGINS = [remarkGfm];
const REHYPE_PLUGINS = [rehypeHeadingIds];

export function Markdown({
  children,
  variant = "dark",
  className,
}: {
  children: string;
  variant?: Variant;
  className?: string;
}) {
  return (
    <div className={clsx("break-words [&>*:first-child]:mt-0", className)}>
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        rehypePlugins={REHYPE_PLUGINS}
        components={COMPONENTS[variant]}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
