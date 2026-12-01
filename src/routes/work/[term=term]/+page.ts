import { error } from '@sveltejs/kit';
import { chapter } from '$lib/chapters';
import { getTerm, sectionsIn, terms } from '$lib/data/works';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () => terms.map((term) => ({ term: term.slug }));

export const load: PageLoad = ({ params }) => {
  const term = getTerm(params.term);
  if (!term) error(404, 'No term by that name');
  return { term, sections: sectionsIn(term.slug), numeral: chapter.term(term.slug) };
};
