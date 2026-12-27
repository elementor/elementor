import {
	getCodeEffectsRemovedMessage,
	notifyCodeEffectsRemoved,
	notifyCodeLeftOut,
} from 'elementor-editor-utils/code-effects-removed-notice';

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
	} );

	it( 'includes the number of removed interactions in the message', () => {
		// Act
		const message = getCodeEffectsRemovedMessage( 3 );

		// Assert
		expect( message ).toContain( '3 interaction(s)' );
	} );

	it( 'shows a toast when code effects were removed', () => {
		// Act
		notifyCodeEffectsRemoved( 2 );

		// Assert
		expect( elementor.notifications.showToast ).toHaveBeenCalledWith( { message: getCodeEffectsRemovedMessage( 2 ) } );
	} );

	it.each( [ [ 0 ], [ undefined ] ] )( 'shows nothing when the count is %s', ( count ) => {
		// Act
		notifyCodeEffectsRemoved( count );

		// Assert
		expect( elementor.notifications.showToast ).not.toHaveBeenCalled();
	} );

	it( 'shows a toast when pasted code was left out', () => {
		// Act
		notifyCodeLeftOut();

		// Assert
		expect( elementor.notifications.showToast ).toHaveBeenCalledTimes( 1 );
	} );
} );
