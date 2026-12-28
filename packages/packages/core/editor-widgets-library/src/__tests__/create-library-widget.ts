import { type LibraryWidget } from '../types';

export const createLibraryWidget = ( overrides: Partial< LibraryWidget > = {} ) =>
	( {
		id: 'pricing-card',
		title: 'Pricing card',
		description: 'A plan with a price',
		keywords: [ 'plan', 'cost' ],
		added_at: '2027-01-10',
		images: [ 'https://example.com/pricing/cover.webp' ],
		is_supported: true,
		required_version: null,
		...overrides,
	} ) as LibraryWidget;
