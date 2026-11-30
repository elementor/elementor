import { filterCreativeIdeas } from '../filter-creative-ideas';

const ideas = [
	{
		id: 'hero',
		title: 'Hero section',
		description: 'Full-width hero',
		previewUrl: 'https://example.com/a.webp',
		prompt: 'Build hero',
	},
	{
		id: 'pricing',
		title: 'Pricing table',
		description: 'Three tiers',
		previewUrl: 'https://example.com/b.webp',
		prompt: 'Build pricing',
	},
];

describe( 'filterCreativeIdeas', () => {
	it( 'should return all ideas when the query is empty', () => {
		expect( filterCreativeIdeas( ideas, '' ) ).toHaveLength( 2 );
	} );

	it( 'should match title and description case-insensitively', () => {
		expect( filterCreativeIdeas( ideas, 'pricing' ) ).toEqual( [ ideas[ 1 ] ] );
		expect( filterCreativeIdeas( ideas, 'HERO' ) ).toEqual( [ ideas[ 0 ] ] );
	} );
} );
