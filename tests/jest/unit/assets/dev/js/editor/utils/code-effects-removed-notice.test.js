import { getCodeEffectsRemovedMessage, notifyCodeLeftOut } from 'elementor-editor-utils/code-effects-removed-notice';

const REMOVED_COUNT = 3;

describe( 'code effects removed notice', () => {
	beforeEach( () => {
		global.__ = ( text ) => text;
		global.sprintf = ( text, value ) => text.replace( '%d', value );
		global.elementor = { notifications: { showToast: jest.fn() } };
	} );

	afterEach( () => {
		delete global.__;
		delete global.sprintf;
		delete global.elementor;
		delete window.ElementorInteractionsConfig;
	} );

	it.each( [
		[ false, 'permission' ],
		[ true, 'recognized' ],
	] )( 'explains the removal when the user can author code is %s', ( canAuthorCode, reason ) => {
		// Arrange
		window.ElementorInteractionsConfig = { canAuthorCode };

		// Act
		const message = getCodeEffectsRemovedMessage( REMOVED_COUNT );
		notifyCodeLeftOut();

		// Assert
		expect( message ).toContain( `${ REMOVED_COUNT } interaction(s)` );
		expect( message ).toContain( reason );
		expect( elementor.notifications.showToast.mock.calls[ 0 ][ 0 ].message ).toContain( reason );
	} );
} );
