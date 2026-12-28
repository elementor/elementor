import { handlePageSettingsTool } from '../handler';

const FEATURED_IMAGE = { id: 34, url: 'https://example.com/featured.png' };

const createContainer = ( values: Record< string, unknown > ) => ( {
	settings: {
		controls: Object.fromEntries( Object.keys( values ).map( ( name ) => [ name, { name } ] ) ),
		get: jest.fn( ( name: string ) => values[ name ] ),
	},
} );

describe( 'v3-page-settings handler', () => {
	let run: jest.Mock;
	let getCurrent: jest.Mock;

	beforeEach( () => {
		run = jest.fn( () => Promise.resolve() );
		getCurrent = jest.fn();

		Object.defineProperty( window, '$e', {
			configurable: true,
			writable: true,
			value: { run },
		} );
		Object.defineProperty( window, 'elementor', {
			configurable: true,
			writable: true,
			value: { documents: { getCurrent } },
		} );
	} );

	afterEach( () => {
		Reflect.deleteProperty( window, '$e' );
		Reflect.deleteProperty( window, 'elementor' );
	} );

	it( 'returns the page settings with a normalized featured image', async () => {
		// Arrange
		const container = createContainer( {
			post_title: 'About',
			post_excerpt: '',
			post_featured_image: { id: '', url: '' },
		} );
		getCurrent.mockReturnValue( { container } );

		// Act
		const result = await handlePageSettingsTool( { action: 'get' } );

		// Assert
		expect( result ).toEqual( {
			post_title: 'About',
			post_excerpt: '',
			post_featured_image: { id: 0, url: '' },
		} );
	} );

	it( 'returns only the fields the document supports', async () => {
		// Arrange
		getCurrent.mockReturnValue( { container: createContainer( { post_title: 'Header' } ) } );

		// Act
		const result = await handlePageSettingsTool( { action: 'get' } );

		// Assert
		expect( result ).toEqual( { post_title: 'Header' } );
	} );

	it( 'sets the patched fields in one command', async () => {
		// Arrange
		const container = createContainer( { post_title: 'About', post_excerpt: '', post_featured_image: {} } );
		const patch = { post_excerpt: 'A short summary', post_featured_image: FEATURED_IMAGE };
		getCurrent.mockReturnValue( { container } );

		// Act
		const result = await handlePageSettingsTool( { action: 'set', patch } );

		// Assert
		expect( run ).toHaveBeenCalledTimes( 1 );
		expect( run ).toHaveBeenCalledWith( 'document/elements/settings', {
			container,
			settings: patch,
			options: { external: true },
		} );
		expect( result ).toEqual( { success: true, ...patch } );
	} );

	it( 'rejects a field the document does not support', async () => {
		// Arrange
		getCurrent.mockReturnValue( { container: createContainer( { post_title: 'Header' } ) } );

		// Act / Assert
		await expect(
			handlePageSettingsTool( { action: 'set', patch: { post_title: 'New', post_excerpt: 'Summary' } } )
		).rejects.toThrow( 'does not support: post_excerpt' );
		expect( run ).not.toHaveBeenCalled();
	} );

	it.each( [
		{ scenario: 'a missing patch', patch: undefined, message: 'patch is required' },
		{ scenario: 'an empty patch', patch: {}, message: 'patch must include at least one of' },
	] )( 'rejects set with $scenario', async ( { patch, message } ) => {
		// Arrange
		getCurrent.mockReturnValue( { container: createContainer( { post_title: 'About' } ) } );

		// Act / Assert
		await expect( handlePageSettingsTool( { action: 'set', patch } ) ).rejects.toThrow( message );
		expect( run ).not.toHaveBeenCalled();
	} );

	it( 'rejects when no document is loaded', async () => {
		// Arrange
		getCurrent.mockReturnValue( null );

		// Act / Assert
		await expect( handlePageSettingsTool( { action: 'get' } ) ).rejects.toThrow( 'not loaded' );
	} );
} );
