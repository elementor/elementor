import { injectEndSideStyles } from 'elementor/modules/agents/assets/js/admin/scanner/end-side-sidebar';

jest.mock( '@elementor-external/angie-sdk', () => ( {
	applyWidth: jest.fn(),
	loadWidth: jest.fn( () => 350 ),
	saveWidth: jest.fn(),
} ) );

const STYLES_ID = 'e-admin-pages-angie-end-side';

describe( 'injectEndSideStyles', () => {
	beforeEach( () => {
		document.getElementById( STYLES_ID )?.remove();
	} );

	it( 'offsets Gutenberg publish panel containers by the Angie sidebar width without overriding width', () => {
		// Arrange
		expect( document.getElementById( STYLES_ID ) ).toBeNull();

		// Act
		injectEndSideStyles();

		// Assert
		const style = document.getElementById( STYLES_ID );
		expect( style ).not.toBeNull();
		expect( style.textContent ).toMatch(
			/html body\.angie-sidebar-active \.interface-interface-skeleton__actions,\s*html body\.angie-sidebar-active \.editor-post-publish-panel\s*\{\s*inset-inline-end:\s*var\(--angie-sidebar-width\)\s*!important;\s*\}/,
		);
	} );

	it( 'draws a start-side border on the sidebar so it is separated from the admin page', () => {
		// Act
		injectEndSideStyles();

		// Assert
		const style = document.getElementById( STYLES_ID );
		expect( style.textContent ).toMatch(
			/body #angie-sidebar-container\s*\{[^}]*border-inline-start:\s*1px solid rgba\(0, 0, 0, 0\.1\);/,
		);
	} );
} );
