import { type CreativeSection } from '../types/creative-idea';
import { filterCreativeIdeas } from './filter-creative-ideas';

export function filterCreativeSections( sections: CreativeSection[], query: string ): CreativeSection[] {
	const normalizedQuery = query.trim().toLowerCase();

	if ( normalizedQuery === '' ) {
		return sections;
	}

	return sections
		.map( ( section ) => ( {
			...section,
			ideas: filterCreativeIdeas( section.ideas, query ),
		} ) )
		.filter( ( section ) => section.ideas.length > 0 );
}