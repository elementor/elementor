import {
	AI_SIDEBAR_STATE_STORAGE_KEY,
	migrateSidebarStateIfNeeded,
	readSidebarState,
	SIDEBAR_STATE_CLOSED,
	SIDEBAR_STATE_OPEN,
	writeSidebarState,
} from '../sidebar-state';

const LEGACY_ADMIN_KEY = 'elementor_admin_pages_angie_sidebar_state';

describe( 'sidebar state', () => {
	beforeEach( () => {
		localStorage.clear();
	} );

	it( 'migrates legacy admin open state into the shared key', () => {
		// Arrange
		localStorage.setItem( LEGACY_ADMIN_KEY, SIDEBAR_STATE_OPEN );

		// Act
		migrateSidebarStateIfNeeded();

		// Assert
		expect( localStorage.getItem( AI_SIDEBAR_STATE_STORAGE_KEY ) ).toBe( SIDEBAR_STATE_OPEN );
		expect( localStorage.getItem( LEGACY_ADMIN_KEY ) ).toBeNull();
	} );

	it( 'migrates legacy editor floating panel open state when admin key is missing', () => {
		// Arrange
		localStorage.setItem(
			'elementor_floating_panels_state',
			JSON.stringify( {
				'angie-panel': { isOpen: true },
			} )
		);

		// Act
		const state = readSidebarState();

		// Assert
		expect( state ).toBe( SIDEBAR_STATE_OPEN );
		expect( localStorage.getItem( AI_SIDEBAR_STATE_STORAGE_KEY ) ).toBe( SIDEBAR_STATE_OPEN );
	} );

	it( 'writes open and closed values to localStorage', () => {
		// Act
		writeSidebarState( true );
		expect( readSidebarState() ).toBe( SIDEBAR_STATE_OPEN );

		writeSidebarState( false );

		// Assert
		expect( readSidebarState() ).toBe( SIDEBAR_STATE_CLOSED );
	} );
} );
