import IconLibrary from 'elementor-editor/components/icons-manager/classes/icon-library';

describe( 'IconLibrary WP icon collections', () => {
	const originalFetch = global.fetch;
	const apiItems = [
		{
			name: 'e-collection/first',
			label: 'First Label',
			content: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2 2h20v20z"/><script>alert(1)</script></svg>',
			keywords: [ 'alpha', 'beta' ],
		},
		{
			name: 'e-collection/second',
			label: '',
			content: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4 4h16v16z"/></svg>',
		},
		{
			name: 'e-collection/empty',
			content: '',
		},
	];

	beforeEach( () => {
		global.fetch = jest.fn();
		global.elementor = {
			config: {
				icons: {
					restUrl: 'https://example.test/wp-json/wp/v2/icons',
					restNonce: 'nonce-123',
				},
			},
			helpers: {
				sanitizeInlineSvg: jest.fn( ( svg ) => svg.replace( /<script>.*?<\/script>/g, '' ) ),
				enqueueEditorStylesheet: jest.fn(),
			},
			iconManager: {
				store: {
					isValid: jest.fn( () => false ),
					get: jest.fn(),
					getIcons: jest.fn(),
					getKey: jest.fn( () => 'test-key' ),
				},
			},
		};
		global.elementorCommon = {
			storage: {
				set: jest.fn(),
				get: jest.fn(),
			},
		};
	} );

	afterEach( () => {
		global.fetch = originalFetch;
		delete global.elementor;
		delete global.elementorCommon;
	} );

	test( 'initIconType loads a WP collection once, normalizes icons and caches them in memory', ( done ) => {
		global.fetch.mockResolvedValue( {
			ok: true,
			json: () => Promise.resolve( apiItems ),
		} );

		const library = new IconLibrary();
		const tab = { name: 'wp-icon-e-collection', wpIconCollection: 'e-collection', label: 'E Collection' };
		const tabCopy = { ... tab };

		library.initIconType( tab, ( loaded ) => {
			expect( loaded.name ).toBe( 'wp-icon-e-collection' );
			expect( loaded.wpIconCollection ).toBe( 'e-collection' );
			expect( Object.keys( loaded.icons ) ).toEqual( [ 'e-collection/first', 'e-collection/second' ] );
			expect( loaded.icons[ 'e-collection/first' ].value ).toBe( 'e-collection/first' );
			expect( loaded.icons[ 'e-collection/first' ].library ).toBe( 'wp-icon' );
			expect( loaded.icons[ 'e-collection/first' ].name ).toBe( 'First Label' );
			expect( loaded.icons[ 'e-collection/first' ].keywords ).toEqual( [ 'alpha', 'beta' ] );
			expect( loaded.icons[ 'e-collection/first' ].content ).not.toContain( '<script>' );
			expect( loaded.icons[ 'e-collection/second' ].name ).toBe( 'e-collection/second' );
			expect( loaded.icons[ 'e-collection/second' ].keywords ).toEqual( [] );

			library.initIconType( tabCopy, ( cached ) => {
				expect( cached.icons ).toEqual( loaded.icons );
				expect( global.fetch ).toHaveBeenCalledTimes( 1 );
				done();
			} );
		} );

		expect( global.fetch ).toHaveBeenCalledTimes( 1 );
		expect( global.fetch.mock.calls[ 0 ][ 0 ] ).toBe( 'https://example.test/wp-json/wp/v2/icons?collection=e-collection' );
		expect( global.fetch.mock.calls[ 0 ][ 1 ].headers[ 'X-WP-Nonce' ] ).toBe( 'nonce-123' );
	} );

	test( 'concurrent requests for the same collection share one fetch and call each callback once', ( done ) => {
		global.fetch.mockResolvedValue( {
			ok: true,
			json: () => Promise.resolve( apiItems ),
		} );

		const library = new IconLibrary();
		const results = [];
		const makeCallback = ( label ) => ( loaded ) => {
			results.push( { label, icons: loaded.icons } );
			if ( 3 === results.length ) {
				expect( results.map( ( r ) => r.label ).sort() ).toEqual( [ 'first', 'second', 'third' ] );
				expect( results.every( ( r ) => 2 === Object.keys( r.icons ).length ) ).toBe( true );
				done();
			}
		};

		library.initIconType( { name: 'wp-icon-e-collection', wpIconCollection: 'e-collection' }, makeCallback( 'first' ) );
		library.initIconType( { name: 'wp-icon-e-collection', wpIconCollection: 'e-collection' }, makeCallback( 'second' ) );
		library.initIconType( { name: 'wp-icon-e-collection', wpIconCollection: 'e-collection' }, makeCallback( 'third' ) );

		expect( global.fetch ).toHaveBeenCalledTimes( 1 );
	} );

	test( 'adds collection as a separate query arg when rest_route is used for plain permalinks', ( done ) => {
		global.elementor.config.icons.restUrl = 'https://example.test/index.php?rest_route=%2Fwp%2Fv2%2Ficons';
		global.fetch.mockResolvedValue( {
			ok: true,
			json: () => Promise.resolve( apiItems ),
		} );

		const library = new IconLibrary();
		library.initIconType( { name: 'wp-icon-e-collection', wpIconCollection: 'e-collection' }, () => {
			const calledUrl = new URL( global.fetch.mock.calls[ 0 ][ 0 ] );
			expect( calledUrl.searchParams.get( 'rest_route' ) ).toBe( '/wp/v2/icons' );
			expect( calledUrl.searchParams.get( 'collection' ) ).toBe( 'e-collection' );
			done();
		} );
	} );

	test( 'does not cache failed collection responses so a later open can retry', ( done ) => {
		global.fetch
			.mockResolvedValueOnce( { ok: false } )
			.mockResolvedValueOnce( { ok: true, json: () => Promise.resolve( apiItems ) } );

		const library = new IconLibrary();
		library.initIconType( { name: 'wp-icon-e-collection', wpIconCollection: 'e-collection' }, ( failed ) => {
			expect( failed.icons ).toEqual( {} );
			expect( library.wpCollectionCache[ 'e-collection' ] ).toBeUndefined();

			library.initIconType( { name: 'wp-icon-e-collection', wpIconCollection: 'e-collection' }, ( retried ) => {
				expect( Object.keys( retried.icons ).length ).toBe( 2 );
				expect( global.fetch ).toHaveBeenCalledTimes( 2 );
				done();
			} );
		} );
	} );

	test( 'completes callbacks when response JSON is null and allows a later retry', ( done ) => {
		global.fetch
			.mockResolvedValueOnce( { ok: true, json: () => Promise.resolve( null ) } )
			.mockResolvedValueOnce( { ok: true, json: () => Promise.resolve( apiItems ) } );

		const library = new IconLibrary();
		library.initIconType( { name: 'wp-icon-e-collection', wpIconCollection: 'e-collection' }, ( first ) => {
			expect( first.icons ).toEqual( {} );

			library.initIconType( { name: 'wp-icon-e-collection', wpIconCollection: 'e-collection' }, ( retried ) => {
				expect( Object.keys( retried.icons ).length ).toBe( 2 );
				expect( global.fetch ).toHaveBeenCalledTimes( 2 );
				done();
			} );
		} );
	} );

	test( 'non-WP tabs do not hit the WP icon registry REST endpoint', () => {
		const library = new IconLibrary();
		library.initIconType( { name: 'fa-solid', fetchJson: '' } );
		expect( global.fetch ).not.toHaveBeenCalled();
	} );
} );
