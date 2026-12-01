import { galleries, terms } from '$lib/data/works';
import { roman } from '$lib/numerals';

/**
 * Every page carries a chapter numeral. They run in sidebar order: selected
 * work (I), then the galleries, the terms and about.
 */
export const chapter = {
  selected: roman(1),
  gallery: (slug: string) => roman(2 + galleries.findIndex((gallery) => gallery.slug === slug)),
  term: (slug: string) => roman(2 + galleries.length + terms.findIndex((term) => term.slug === slug)),
  about: roman(2 + galleries.length + terms.length)
};
