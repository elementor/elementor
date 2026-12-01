import { filterCreativeSections } from '../filter-creative-sections';

const sections = [
	{
		id: 'interactive-gallery',
		title: 'Interactive gallery',
		ideas: [
			{
				id: 'countdown',
				title: 'Product countdown',
				description: 'Timer widget',
				previewUrl: 'https://example.com/a.webp',
				prompt: 'Countdown',
			},
		],
	},
	{
		id: 'layouts',
		title: 'Layouts',
		ideas: [
			{
				id: 'hero',
				title: 'Hero section',
				description: 'Full-width hero',
				previewUrl: 'https://example.com/b.webp',
				prompt: 'Build hero',
			},
		],
	},
];

describe( 'filterCreativeSections', () => {
	it( 'should return all sections when the query is empty', () => {
		expect( filterCreativeSections( sections, '' ) ).toHaveLength( 2 );
	} );

	it( 'should drop sections with no matching ideas', () => {
		expect( filterCreativeSections( sections, 'hero' ) ).toEqual( [ sections[ 1 ] ] );
	} );
} );