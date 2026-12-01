import { error } from '@sveltejs/kit';
import { chapter } from '$lib/chapters';
import { galleries, getGallery, worksIn } from '$lib/data/works';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () => galleries.map((gallery) => ({ gallery: gallery.slug }));

export const load: PageLoad = ({ params }) => {
  const gallery = getGallery(params.gallery);
  if (!gallery) error(404, 'No gallery by that name');
  return { gallery, items: worksIn(gallery.slug), numeral: chapter.gallery(gallery.slug) };
};
