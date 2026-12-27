import NavigationTracking from 'elementor-app/event-track/dashboard/navigation';
import WpDashboardTracking from 'elementor-app/event-track/wp-dashboard-tracking';
import eventsConfig from 'elementor/core/common/modules/events-manager/assets/js/events-config';

describe( 'NavigationTracking redesigned sidebar', () => {
	let dispatchEvent;

	beforeEach( () => {
		dispatchEvent = jest.fn();
		jest.spyOn( WpDashboardTracking, 'trackNavClicked' ).mockImplementation( () => {} );

		window.elementorCommon = {
			config: { editor_events: { can_send_events: true, menuEventIds: { 'admin.php?page=elementor-tools': 'tools' } } },
			eventsManager: { config: eventsConfig, dispatchEvent },
		};

		document.body.innerHTML = `
			<ul id="adminmenu">
				<li class="menu-top wp-has-submenu" id="toplevel_page_elementor-home">
					<ul class="wp-submenu"><li><a href="admin.php?page=elementor-tools">Tools</a></li></ul>
				</li>
			</ul>
		`;

		NavigationTracking.init();
	} );

	afterEach( () => {
		NavigationTracking.destroy();
		document.body.className = '';
		delete window.elementorCommon;
		jest.restoreAllMocks();
	} );

	it( 'should send one sidebar event and one nav click for a redesigned menu link', () => {
		// Arrange
		document.body.classList.add( 'e-admin-navigation-active' );

		// Act
		document.querySelector( 'a' ).click();

		// Assert
		expect( dispatchEvent ).toHaveBeenCalledTimes( 1 );
		expect( dispatchEvent ).toHaveBeenCalledWith( 'sidebar_menu_item_clicked', expect.objectContaining( { target_name: 'tools' } ) );
		const [ , payload ] = dispatchEvent.mock.calls[ 0 ];
		expect( payload ).not.toHaveProperty( 'location_l1' );
		expect( payload.nav_click_id ).toEqual( expect.any( String ) );
		expect( WpDashboardTracking.trackNavClicked ).toHaveBeenCalledTimes( 1 );
		expect( WpDashboardTracking.trackNavClicked ).toHaveBeenCalledWith( 'tools', null, 'submenu', payload.nav_click_id );
	} );

	it.each( [ 'contextual_nav', 'addons_dropdown' ] )( 'should forward the %s area of a nav click event', ( area ) => {
		// Arrange
		const event = new CustomEvent( 'elementor/admin/nav-click', { detail: { itemId: 'tools', area } } );

		// Act
		window.dispatchEvent( event );

		// Assert
		expect( WpDashboardTracking.trackNavClicked ).toHaveBeenCalledWith( 'tools', null, area, undefined );
	} );

	it( 'should not send the sidebar event under the legacy navigation', () => {
		// Act
		document.querySelector( 'a' ).click();

		// Assert
		expect( dispatchEvent ).not.toHaveBeenCalled();
		expect( WpDashboardTracking.trackNavClicked ).toHaveBeenCalledTimes( 1 );
	} );
} );
