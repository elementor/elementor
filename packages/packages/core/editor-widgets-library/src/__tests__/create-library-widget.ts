import { type LibraryWidget } from '../types';

export const createLibraryWidget = ( overrides: Partial< LibraryWidget > = {} ): LibraryWidget => ( {
	id: 'pricing-card',
	title: 'Pricing card',
	description: 'A plan with a price',
	keywords: [ 'plan', 'cost' ],
	categories: [ 'Cards' ],
	added_at: '2027-01-10',
	images: [ 'https://example.com/pricing/cover.webp' ],
	required_version: '4.6.0',
	...overrides,
} );
