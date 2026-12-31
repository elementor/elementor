import helpers, { sanitizeUrl, validateHTMLTag } from 'elementor-editor-utils/helpers';

const TEST_ALLOWED_HTML_WRAPPER_TAGS = [ 'a', 'div', 'form', 'span' ];

describe( 'elementor.helpers.sanitizeUrl', () => {
	test( 'should not affect valid URL', () => {
		expect( sanitizeUrl( 'https://example.com/?param=1' ) )
			.toBe( 'https://example.com/?param=1' );

		expect( sanitizeUrl( 'https://127.0.0.1/?page=homepage' ) )
			.toBe( 'https://127.0.0.1/?page=homepage' );

		expect( sanitizeUrl( 'https://mail.google.com/' ) )
			.toBe( 'https://mail.google.com/' );
	} );

	test( 'should translate URL containing unicode letters', () => {
		expect( sanitizeUrl( 'https://t.me/?page=garçon' ) )
			.toBe( 'https://t.me/?page=gar%C3%A7on' );
	} );

	test( 'should transform " character to prevent attribute leaks during html-rendering', () => {
		expect( sanitizeUrl( 'https://ex.com/?hack=22" style="display:block;"' ) )
			.toBe( 'https://ex.com/?hack=22%22%20style=%22display:block;%22' );
	} );

	test( 'should not allow injecting script tags', () => {
		expect( sanitizeUrl( '"><script>alert( "my-script" );</script>' ) )
			.toBe( '%22%3E%3Cscript%3Ealert(%20%22my-script%22%20);%3C/script%3E' );
	} );
} );

describe( 'elementor.helpers.validateHTMLTag', () => {
	beforeEach( () => {
		global.elementorCommon = {
			config: {
				allowedHTMLWrapperTags: TEST_ALLOWED_HTML_WRAPPER_TAGS,
			},
		};
	} );

	afterEach( () => {
		delete global.elementorCommon;
	} );

	test( 'should return the tag when it is in the localized allowed list', () => {
		expect( validateHTMLTag( 'form' ) ).toBe( 'form' );
		expect( validateHTMLTag( 'script' ) ).toBe( 'div' );
	} );

	test( 'should return the tag when it is added via localized config', () => {
		global.elementorCommon.config.allowedHTMLWrapperTags = [ ...TEST_ALLOWED_HTML_WRAPPER_TAGS, 'custom-tag' ];

		expect( validateHTMLTag( 'custom-tag' ) ).toBe( 'custom-tag' );
	} );

	test( 'should fail closed to div when the localized config is missing, even for an otherwise-safe tag', () => {
		delete global.elementorCommon;

		expect( validateHTMLTag( 'a' ) ).toBe( 'div' );
	} );
} );

describe( 'elementor.helpers.sanitizeInlineSvg', () => {
	test( 'returns empty string for empty input', () => {
		expect( helpers.sanitizeInlineSvg( '' ) ).toBe( '' );
	} );

	test( 'keeps a simple svg root', () => {
		const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
		const result = helpers.sanitizeInlineSvg( svg );

		expect( result.toLowerCase() ).toContain( '<svg' );
		expect( result.toLowerCase() ).toContain( 'rect' );
	} );

	test( 'strips script and event handlers from svg markup', () => {
		const svg = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><rect onload="alert(1)" width="1" height="1"/></svg>';
		const result = helpers.sanitizeInlineSvg( svg );

		expect( result.toLowerCase() ).not.toContain( 'script' );
		expect( result.toLowerCase() ).not.toContain( 'onload' );
		expect( result.toLowerCase() ).not.toContain( 'alert' );
	} );

	test( 'rejects html that is not an svg document', () => {
		expect( helpers.sanitizeInlineSvg( '<img src=x onerror=alert(1)>' ) ).toBe( '' );
	} );
} );

describe( 'elementor.helpers.fetchInlineSvg', () => {
	const originalFetch = global.fetch;

	beforeEach( () => {
		global.fetch = jest.fn();
		delete global.elementor;
	} );

	afterEach( () => {
		global.fetch = originalFetch;
		delete global.elementor;
	} );

	test( 'does not fetch data urls', ( done ) => {
		helpers.fetchInlineSvg( 'data:text/html,%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E', ( data ) => {
			expect( data ).toBe( '' );
			expect( global.fetch ).not.toHaveBeenCalled();
			done();
		} );
	} );

	test( 'does not fetch off-site https urls', ( done ) => {
		helpers.fetchInlineSvg( 'https://evil.example/icon.svg', ( data ) => {
			expect( data ).toBe( '' );
			expect( global.fetch ).not.toHaveBeenCalled();
			done();
		} );
	} );

	test( 'sanitizes same-origin svg responses', ( done ) => {
		const svgUrl = `${ window.location.origin }/wp-content/uploads/icon.svg`;
		global.fetch.mockResolvedValue( {
			ok: true,
			text: () => Promise.resolve( '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><circle r="1"/></svg>' ),
		} );

		helpers.fetchInlineSvg( svgUrl, ( data ) => {
			expect( global.fetch ).toHaveBeenCalledWith( svgUrl, { credentials: 'same-origin' } );
			expect( data.toLowerCase() ).toContain( '<svg' );
			expect( data.toLowerCase() ).not.toContain( 'script' );
			expect( data.toLowerCase() ).not.toContain( 'alert' );
			done();
		} );
	} );

	test( 'allows the configured uploads origin', ( done ) => {
		const uploadsOrigin = 'https://cdn.example.com';
		global.elementor = {
			config: {
				urls: {
					upload: `${ uploadsOrigin }/wp-content/uploads/`,
				},
			},
		};
		const svgUrl = `${ uploadsOrigin }/wp-content/uploads/icon.svg`;
		global.fetch.mockResolvedValue( {
			ok: true,
			text: () => Promise.resolve( '<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>' ),
		} );

		helpers.fetchInlineSvg( svgUrl, ( data ) => {
			expect( global.fetch ).toHaveBeenCalledWith( svgUrl, { credentials: 'same-origin' } );
			expect( data.toLowerCase() ).toContain( '<svg' );
			done();
		} );
	} );

	test( 'preserves defs and use elements', ( done ) => {
		const svgUrl = `${ window.location.origin }/wp-content/uploads/icon.svg`;
		const svgWithUse = '<svg xmlns="http://www.w3.org/2000/svg"><defs><circle id="dot" r="1"/></defs><use href="#dot" x="5" y="5"/></svg>';
		global.fetch.mockResolvedValue( {
			ok: true,
			text: () => Promise.resolve( svgWithUse ),
		} );

		helpers.fetchInlineSvg( svgUrl, ( data ) => {
			expect( data.toLowerCase() ).toContain( '<defs' );
			expect( data.toLowerCase() ).toContain( '<use' );
			expect( data.toLowerCase() ).toContain( 'href="#dot"' );
			done();
		} );
	} );

	test( 'preserves non-breaking space characters', ( done ) => {
		const svgUrl = `${ window.location.origin }/wp-content/uploads/icon.svg`;
		const svgWithNbsp = '<svg xmlns="http://www.w3.org/2000/svg"><text>Hello&#160;World</text></svg>';
		global.fetch.mockResolvedValue( {
			ok: true,
			text: () => Promise.resolve( svgWithNbsp ),
		} );

		helpers.fetchInlineSvg( svgUrl, ( data ) => {
			expect( data ).toContain( 'Hello' );
			expect( data ).toContain( 'World' );
			done();
		} );
	} );

	test( 'strips external use hrefs', ( done ) => {
		const svgUrl = `${ window.location.origin }/wp-content/uploads/icon.svg`;
		const svgWithExternalUse = '<svg xmlns="http://www.w3.org/2000/svg"><use href="https://evil.example/sprite.svg#icon"/><use href="#safe"/></svg>';
		global.fetch.mockResolvedValue( {
			ok: true,
			text: () => Promise.resolve( svgWithExternalUse ),
		} );

		helpers.fetchInlineSvg( svgUrl, ( data ) => {
			expect( data.toLowerCase() ).toContain( 'href="#safe"' );
			expect( data.toLowerCase() ).not.toContain( 'evil.example' );
			done();
		} );
	} );

	test( 'strips xlink:href from external use', ( done ) => {
		const svgUrl = `${ window.location.origin }/wp-content/uploads/icon.svg`;
		const svgWithXlinkUse = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><use xlink:href="https://evil.example/sprite.svg#icon"/></svg>';
		global.fetch.mockResolvedValue( {
			ok: true,
			text: () => Promise.resolve( svgWithXlinkUse ),
		} );

		helpers.fetchInlineSvg( svgUrl, ( data ) => {
			expect( data.toLowerCase() ).not.toContain( 'evil.example' );
			done();
		} );
	} );
} );

describe( 'elementor.helpers WP icon registry helpers', () => {
	const originalFetch = global.fetch;
	const svgContent = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M2 12h20"/><script>alert(1)</script></svg>';

	beforeEach( () => {
		global.fetch = jest.fn();
		helpers._wpIconSvgs = {};
		helpers._wpIconSvgCallbacks = {};
		helpers._wpIconSvgErrors = {};
		global.elementor = {
			config: {
				icons: {
					restUrl: 'https://example.test/wp-json/wp/v2/icons',
					restNonce: 'test-nonce',
				},
			},
		};
	} );

	afterEach( () => {
		global.fetch = originalFetch;
		delete global.elementor;
	} );

	test( 'fetchWpIconSvg fetches the namespaced icon and caches sanitized SVG', ( done ) => {
		global.fetch.mockResolvedValue( {
			ok: true,
			json: () => Promise.resolve( { name: 'core/arrow-right', content: svgContent } ),
		} );

		helpers.fetchWpIconSvg( 'core/arrow-right', ( svg ) => {
			expect( global.fetch ).toHaveBeenCalledTimes( 1 );
			expect( global.fetch.mock.calls[ 0 ][ 0 ] ).toBe( 'https://example.test/wp-json/wp/v2/icons/core/arrow-right' );
			expect( global.fetch.mock.calls[ 0 ][ 1 ].headers[ 'X-WP-Nonce' ] ).toBe( 'test-nonce' );
			expect( svg ).toContain( '<svg' );
			expect( svg ).not.toContain( 'script' );

			helpers.fetchWpIconSvg( 'core/arrow-right', ( cached ) => {
				expect( cached ).toBe( svg );
				expect( global.fetch ).toHaveBeenCalledTimes( 1 );
				done();
			} );
		} );
	} );

	test( 'fetchWpIconSvg queues concurrent callbacks without extra requests', ( done ) => {
		global.fetch.mockResolvedValue( {
			ok: true,
			json: () => Promise.resolve( { name: 'core/arrow-right', content: svgContent } ),
		} );

		const results = [];
		const onResult = ( svg ) => {
			results.push( svg );
			if ( 2 === results.length ) {
				expect( results[ 0 ] ).toContain( '<svg' );
				expect( results[ 1 ] ).toBe( results[ 0 ] );
				done();
			}
		};

		helpers.fetchWpIconSvg( 'core/arrow-right', onResult );
		helpers.fetchWpIconSvg( 'core/arrow-right', onResult );
		expect( global.fetch ).toHaveBeenCalledTimes( 1 );
	} );

	test( 'fetchWpIconSvg returns empty string for invalid names and failed requests without caching failures forever', ( done ) => {
		helpers.fetchWpIconSvg( 'invalid-name', ( svg ) => {
			expect( svg ).toBe( '' );
		} );

		global.fetch.mockResolvedValueOnce( { ok: false } );
		helpers.fetchWpIconSvg( 'core/missing', ( svg ) => {
			expect( svg ).toBe( '' );
			expect( helpers._wpIconSvgs[ 'core/missing' ] ).toBeUndefined();

			helpers.fetchWpIconSvg( 'core/missing', ( cooldownSvg ) => {
				expect( cooldownSvg ).toBe( '' );
				expect( global.fetch ).toHaveBeenCalledTimes( 1 );

				const now = Date.now();
				const nowSpy = jest.spyOn( Date, 'now' ).mockReturnValue( now + 31000 );
				global.fetch.mockResolvedValueOnce( {
					ok: true,
					json: () => Promise.resolve( { name: 'core/missing', content: '<svg viewBox="0 0 10 10"><path d="M0 0h10v10z"/></svg>' } ),
				} );

				helpers.fetchWpIconSvg( 'core/missing', ( retriedSvg ) => {
					nowSpy.mockRestore();
					expect( global.fetch ).toHaveBeenCalledTimes( 2 );
					expect( retriedSvg ).toContain( '<svg' );
					done();
				} );
			} );
		} );
	} );

	test( 'fetchWpIconSvg extends rest_route for plain permalinks', ( done ) => {
		global.elementor.config.icons.restUrl = 'https://example.test/index.php?rest_route=%2Fwp%2Fv2%2Ficons';
		global.fetch.mockResolvedValue( {
			ok: true,
			json: () => Promise.resolve( { name: 'core/arrow-right', content: svgContent } ),
		} );

		helpers.fetchWpIconSvg( 'core/arrow-right', ( svg ) => {
			const calledUrl = new URL( global.fetch.mock.calls[ 0 ][ 0 ] );
			expect( calledUrl.searchParams.get( 'rest_route' ) ).toBe( '/wp/v2/icons/core/arrow-right' );
			expect( svg ).toContain( '<svg' );
			done();
		} );
	} );

	test( 'renderIcon renders cached wp-icon inline SVG for panel and string return types', () => {
		const svg = helpers.sanitizeInlineSvg( svgContent );
		helpers._wpIconSvgs[ 'core/arrow-right' ] = svg;

		expect( helpers.renderIcon( null, { library: 'wp-icon', value: 'core/arrow-right' }, {}, 'i', 'panel' ) ).toBe( svg );
		expect( helpers.renderIcon( null, { library: 'wp-icon', value: 'core/arrow-right' }, {}, 'i', 'value' ) ).toBe( svg );
		expect( helpers.renderIcon( null, { library: 'wp-icon', value: 'core/arrow-right' }, {}, 'i', 'object' ) ).toEqual( { rendered: true, value: svg } );
	} );

	test( 'renderIcon fetches uncached wp-icon and returns empty until cached', () => {
		const view = { render: jest.fn() };
		global.fetch.mockResolvedValue( {
			ok: true,
			json: () => Promise.resolve( { name: 'core/arrow-right', content: svgContent } ),
		} );

		const initial = helpers.renderIcon( view, { library: 'wp-icon', value: 'core/arrow-right' }, {}, 'i', 'object' );
		expect( initial ).toEqual( { rendered: false } );
		expect( global.fetch ).toHaveBeenCalledTimes( 1 );
	} );
} );
