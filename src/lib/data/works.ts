import data from './works.json';
import manifest from '$lib/media/manifest.json';

/** Converted files in src/lib/media, resolved to their hashed build URLs. */
const urls = import.meta.glob<string>('/src/lib/media/*.{webp,mp4}', {
  eager: true,
  query: '?url',
  import: 'default'
});

function url(file: string): string {
  const found = urls[`/src/lib/media/${file}`];
  if (!found) throw new Error(`media file missing: ${file} — run "npm run media"`);
  return found;
}

export type Gallery = {
  slug: string;
  label: string;
  /** One line, used only as the page description for search engines. */
  intro: string;
};

/** A school term. Its page shows everything made in it, sorted by category. */
export type Term = {
  slug: string;
  label: string;
};

export type Category = {
  slug: string;
  label: string;
};

/** One category's pieces on a term page. */
export type Section = Category & { items: Work[] };

type WorkSource = {
  id: string;
  gallery: string;
  term: string;
  category: string;
  title: string;
  alt: string;
  tool: string;
  year: number;
  /** Light artwork on a transparent background: shown inset on a dark tile rather than cropped to fill. */
  inset?: boolean;
};

type MediaEntry = {
  kind: string;
  width: number;
  height: number;
  duration?: number;
  files: string[];
};

export type Work = WorkSource & {
  kind: 'image' | 'animation';
  width: number;
  height: number;
  /** Seconds; animations only. */
  duration?: number;
  /** Small version for the grid: an image, or a looping clip for animations. */
  thumb: string;
  /** Still frame shown before an animation loads. Same as `thumb` for images. */
  poster: string;
  /** Full-size file shown in the lightbox. */
  full: string;
};

const media = manifest.works as Record<string, MediaEntry>;

export const galleries: Gallery[] = data.galleries;
export const terms: Term[] = data.terms;
export const categories: Category[] = data.categories;

// Galleries and terms share the /work/ address space.
for (const term of terms) {
  if (galleries.some((gallery) => gallery.slug === term.slug)) {
    throw new Error(`works.json: "${term.slug}" is both a gallery and a term`);
  }
}

const known = (list: { slug: string }[], slug: string) => list.some((entry) => entry.slug === slug);

export const works: Work[] = (data.works as WorkSource[]).map((work) => {
  const entry = media[work.id];
  if (!entry) throw new Error(`no converted media for "${work.id}" — run "npm run media"`);
  // A typo here would silently drop the piece from its pages, so fail loudly instead.
  if (!known(galleries, work.gallery)) throw new Error(`"${work.id}": unknown gallery "${work.gallery}"`);
  if (!known(terms, work.term)) throw new Error(`"${work.id}": unknown term "${work.term}"`);
  if (!known(categories, work.category)) throw new Error(`"${work.id}": unknown category "${work.category}"`);
  const animation = entry.kind === 'animation';
  return {
    id: work.id,
    gallery: work.gallery,
    term: work.term,
    category: work.category,
    title: work.title,
    alt: work.alt,
    tool: work.tool,
    year: work.year,
    inset: work.inset ?? false,
    kind: animation ? 'animation' : 'image',
    width: entry.width,
    height: entry.height,
    duration: entry.duration,
    thumb: url(animation ? `${work.id}.thumb.mp4` : `${work.id}.thumb.webp`),
    poster: url(animation ? `${work.id}.poster.webp` : `${work.id}.thumb.webp`),
    full: url(animation ? `${work.id}.mp4` : `${work.id}.webp`)
  };
});

const byId = new Map(works.map((work) => [work.id, work]));

/** The hand-picked mix on the front page, in the order listed in works.json. */
export const selected: Work[] = (data.selected as string[]).map((id) => {
  const work = byId.get(id);
  if (!work) throw new Error(`works.json "selected" names an unknown work: ${id}`);
  return work;
});

export function getGallery(slug: string): Gallery | undefined {
  return galleries.find((gallery) => gallery.slug === slug);
}

export function worksIn(slug: string): Work[] {
  return works.filter((work) => work.gallery === slug);
}

export function getTerm(slug: string): Term | undefined {
  return terms.find((term) => term.slug === slug);
}

/** A term's pieces grouped by category, in category order. Empty categories are left out. */
export function sectionsIn(term: string): Section[] {
  return categories
    .map((category) => ({
      ...category,
      items: works.filter((work) => work.term === term && work.category === category.slug)
    }))
    .filter((section) => section.items.length > 0);
}

const brand = manifest.brand as Record<string, { width: number; height: number; file: string }>;

/** The personal logo, trimmed for the sidebar. */
export const logo = {
  src: url(brand.logo.file),
  width: brand.logo.width,
  height: brand.logo.height
};

/** The mark on its own, without the wordmark. */
export const mark = {
  src: url(brand.mark.file),
  width: brand.mark.width,
  height: brand.mark.height
};
