import ActionControlTracking from 'elementor-app/event-track/dashboard/action-controls';
import { DashboardUtils } from 'elementor-app/event-track/dashboard/utils';
import WpDashboardTracking, { CONTROL_TYPES } from 'elementor-app/event-track/wp-dashboard-tracking';

describe( 'ActionControlTracking secondary bar', () => {
	beforeEach( () => {
		jest.spyOn( DashboardUtils, 'isElementorPage' ).mockReturnValue( true );
		jest.spyOn( WpDashboardTracking, 'trackActionControl' ).mockImplementation( () => {} );

		document.body.innerHTML = `
			<div id="editor-one-secondary-bar">
				<a href="#settings">Settings</a>
				<button data-id="addons_dropdown_open">Addons</button>
			</div>
			<div id="editor-one-secondary-bar-addons">
				<a href="#dev-tools">Dev Tools</a>
			</div>
		`;

		ActionControlTracking.init();
	} );

	afterEach( () => {
		ActionControlTracking.destroy();
		document.body.innerHTML = '';
		jest.restoreAllMocks();
	} );

	it( 'should not track the tab and addon links', () => {
		// Act
		document.querySelectorAll( 'a' ).forEach( ( link ) => link.click() );

		// Assert
		expect( WpDashboardTracking.trackActionControl ).not.toHaveBeenCalled();
	} );

	it( 'should track the Addons button', () => {
		// Act
		document.querySelector( 'button' ).click();

		// Assert
		expect( WpDashboardTracking.trackActionControl ).toHaveBeenCalledTimes( 1 );
		expect( WpDashboardTracking.trackActionControl ).toHaveBeenCalledWith( 'addons_dropdown_open', CONTROL_TYPES.BUTTON );
	} );
} );
