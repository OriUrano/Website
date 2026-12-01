import type { ParamMatcher } from '@sveltejs/kit';
import { terms } from '$lib/data/works';

/** /work/trimester-1/ is a term page; any other /work/<name>/ is a gallery. */
export const match: ParamMatcher = (param) => terms.some((term) => term.slug === param);
