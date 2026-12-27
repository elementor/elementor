import MenuPromotionTracking from 'elementor-app/event-track/dashboard/menu-promotion';
import WpDashboardTracking from 'elementor-app/event-track/wp-dashboard-tracking';

const MENU_HREF = 'admin.php?page=elementor-one-upgrade';

describe( 'MenuPromotionTracking', () => {
	beforeEach( () => {
		jest.spyOn( WpDashboardTracking, 'trackPromoClicked' ).mockImplementation( () => {} );
		document.body.innerHTML = `<a href="${ MENU_HREF }">Upgrade</a>`;
		MenuPromotionTracking.init();
	} );

	afterEach( () => {
		MenuPromotionTracking.destroy();
		delete window.elementorCommon;
		jest.restoreAllMocks();
	} );

	it.each( [
		[ 'Upgrade', null, MENU_HREF ],
		[ 'Renew', 'https://go.elementor.com/wp-menu-renew/', 'https://go.elementor.com/wp-menu-renew/' ],
		[ 'Unlock', 'https://go.elementor.com/go-pro-advanced-elementor-menu/', 'https://go.elementor.com/go-pro-advanced-elementor-menu/' ],
	] )( 'should report the %s menu action and send it immediately', ( promoName, subscriptionActionUrl, destination ) => {
		// Arrange
		window.elementorCommon = { config: { editor_events: { subscriptionActionUrl } } };

		// Act
		document.querySelector( 'a' ).click();

		// Assert
		expect( WpDashboardTracking.trackPromoClicked ).toHaveBeenCalledWith( promoName, destination, 'elementor-one-upgrade', { send_immediately: true } );
	} );
} );
