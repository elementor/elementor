import { getCreativeCatalog, getCreativeIdeas } from '../creative-catalog';

describe( 'creative catalog', () => {
	it( 'should return the hardcoded catalog when config is missing', () => {
		expect( getCreativeIdeas().length ).toBeGreaterThan( 0 );
		expect( getCreativeCatalog().sections[ 0 ].ideas[ 0 ] ).toMatchObject( {
			id: expect.any( String ),
			title: expect.any( String ),
			prompt: expect.any( String ),
		} );
	} );

	it( 'should prefer valid config ideas over the hardcoded catalog', () => {
		const configured = {
			id: 'from-config',
			title: 'From config',
			description: 'Desc',
			previewUrl: 'https://example.com/a.webp',
			prompt: 'Prompt',
		};

		window.elementor = {
			config: {
				creativeCatalog: {
					ideas: [ configured ],
				},
			},
		} as never;

		expect( getCreativeIdeas() ).toEqual( [ configured ] );

		delete window.elementor;
	} );
} );
