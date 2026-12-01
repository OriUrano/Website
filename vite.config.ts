import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

/**
 * The fields of a works.json entry that the site shows. Everything else
 * (source file, caption, crop, flatten, margin, poster, trim, and the brand block) is
 * for scripts/build-media.mjs only and is kept out of what the browser gets.
 */
const PUBLIC_WORK_KEYS = ['id', 'gallery', 'term', 'category', 'title', 'alt', 'tool', 'year', 'inset'];

function publicWorksJson(): Plugin {
  return {
    name: 'public-works-json',
    enforce: 'pre',
    transform(code, id) {
      if (!id.split('?')[0].endsWith('/src/lib/data/works.json')) return;
      const { galleries, terms, categories, selected, works } = JSON.parse(code);
      const pick = (work: Record<string, unknown>) =>
        Object.fromEntries(PUBLIC_WORK_KEYS.filter((key) => key in work).map((key) => [key, work[key]]));
      const kept = { galleries, terms, categories, selected, works: works.map(pick) };
      return { code: JSON.stringify(kept), map: null };
    }
  };
}

export default defineConfig({
  plugins: [publicWorksJson(), tailwindcss(), sveltekit()]
});
