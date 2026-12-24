import {
	getNewStandardState,
	isNewStandardCheck,
} from 'elementor/modules/agents/assets/js/admin/scanner/scanner-new-standards';

describe( 'scanner-new-standards', () => {
	it( 'recognizes the personal agent protocol check ids', () => {
		// Act & Assert
		expect( isNewStandardCheck( { id: 'pap-discovery' } ) ).toBe( true );
		expect( isNewStandardCheck( { id: 'PAP-cross-protocol' } ) ).toBe( true );
		expect( isNewStandardCheck( { id: 'sitemap' } ) ).toBe( false );
	} );

	it( 'prefers the state sent by the scan', () => {
		// Act
		const state = getNewStandardState( { id: 'pap-discovery', status: 'neutral', state: 'pass' } );

		// Assert
		expect( state ).toBe( 'pass' );
	} );

	it.each( [
		[ { status: 'pass' }, 'pass' ],
		[ { status: 'partial' }, 'partial' ],
		[ { status: 'fail' }, 'partial' ],
		[ { status: 'na' }, 'na' ],
		[ { status: 'neutral', message: 'Not set up: no /.well-known/poppy.json' }, 'not-set-up' ],
		[ { status: 'neutral', message: 'Couldn\'t verify this check' }, 'unverified' ],
		[ { status: 'pending' }, 'unverified' ],
	] )( 'derives the state of an older report row %j as %s', ( check, expectedState ) => {
		// Act
		const state = getNewStandardState( { id: 'pap-discovery', ...check } );

		// Assert
		expect( state ).toBe( expectedState );
	} );
} );
