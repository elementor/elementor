import { getAccessiblePanelPostTypes, getPostTypeCreateCapability, getRequest } from '../api/post';
import {
	getSiteContentType,
	getSiteContentTypes,
	isSiteContentCreateLocked,
	isSiteContentType,
	registerSiteContentType,
	resetSiteContentTypes,
} from '../content-types';
import { createPopupsContentType } from './content-type-fixtures';

const mockApiFetch = jest.fn();

jest.mock( '@wordpress/api-fetch', () => ( {
	__esModule: true,
	default: ( ...args: unknown[] ) => mockApiFetch( ...args ),
} ) );

describe( 'site content types', () => {
	afterEach( () => {
		resetSiteContentTypes();
		mockApiFetch.mockReset();
	} );

	it( 'registers Pages and Posts by default', () => {
		expect( getSiteContentTypes().map( ( { slug } ) => slug ) ).toEqual( [ 'page', 'post' ] );
		expect( getSiteContentType( 'page' ).supportsHomepage ).toBe( true );
	} );

	it( 'orders registered types by priority', () => {
		registerSiteContentType( createPopupsContentType( { priority: 15 } ) );

		expect( getSiteContentTypes().map( ( { slug } ) => slug ) ).toEqual( [ 'page', 'popups', 'post' ] );
	} );

	it( 'gates a registered type by its capability', () => {
		registerSiteContentType( createPopupsContentType( { restBase: 'popups', capability: 'edit_popups' } ) );

		expect( getAccessiblePanelPostTypes( { edit_pages: true, edit_popups: false } ) ).toEqual( [ 'page' ] );
		expect( getAccessiblePanelPostTypes( { edit_pages: true, edit_popups: true } ) ).toEqual( [
			'page',
			'popups',
		] );
	} );

	it( 'needs manage_options for a type listed from the template library REST base, whatever it registers', () => {
		// Core answers 403 on `elementor_library` REST routes to anyone else, so Authors and Editors would get a section
		// that never loads.
		registerSiteContentType(
			createPopupsContentType( { restBase: 'elementor_library', capability: 'edit_posts' } )
		);

		expect( getPostTypeCreateCapability( 'popups' ) ).toBe( 'manage_options' );
		expect( getAccessiblePanelPostTypes( { edit_pages: true, edit_posts: true } ) ).toEqual( [ 'page', 'post' ] );
		expect( getAccessiblePanelPostTypes( { edit_pages: true, edit_posts: true, manage_options: true } ) ).toEqual( [
			'page',
			'post',
			'popups',
		] );
	} );

	it( 'throws for an unknown type and resets to the defaults', () => {
		registerSiteContentType( createPopupsContentType() );
		resetSiteContentTypes();

		expect( isSiteContentType( 'popups' ) ).toBe( false );
		expect( () => getSiteContentType( 'popups' ) ).toThrow( 'Site content type "popups" is not registered.' );
	} );

	it( 'reports the create lock of a type', () => {
		registerSiteContentType( createPopupsContentType( { isCreateLocked: () => true } ) );

		expect( isSiteContentCreateLocked( 'popups' ) ).toBe( true );
		expect( isSiteContentCreateLocked( 'page' ) ).toBe( false );
	} );

	it( 'lists a registered type from its REST base with its extra query params', async () => {
		registerSiteContentType( createPopupsContentType() );
		mockApiFetch.mockResolvedValue( {
			json: async () => [],
			headers: { get: () => '0' },
		} );

		await getRequest( 'popups', 1 );

		const { path } = mockApiFetch.mock.calls[ 0 ][ 0 ] as { path: string };
		expect( path ).toMatch( /^\/wp\/v2\/elementor_library\?/ );
		expect( path ).toContain( 'elementor_site_content_popups=1' );
	} );
} );
