import { type CreativeIdea } from '../types/creative-idea';

export function filterCreativeIdeas( ideas: CreativeIdea[], query: string ): CreativeIdea[] {
	const normalizedQuery = query.trim().toLowerCase();

	if ( normalizedQuery === '' ) {
		return ideas;
	}

	return ideas.filter( ( idea ) => {
		const haystack = `${ idea.title } ${ idea.description }`.toLowerCase();

		return haystack.includes( normalizedQuery );
	} );
}
