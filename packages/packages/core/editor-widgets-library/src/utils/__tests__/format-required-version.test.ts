import { formatRequiredVersion } from '../format-required-version';

describe( 'formatRequiredVersion', () => {
	it.each( [
		[ '4.8.0', '4.8' ],
		[ '4.8.1', '4.8.1' ],
		[ '4.10.0', '4.10' ],
		[ '4.8.10', '4.8.10' ],
		[ '5.0.0', '5.0' ],
		[ '4.0', '4.0' ],
	] )( 'should format %s as %s', ( version, expected ) => {
		// Act & Assert.
		expect( formatRequiredVersion( version ) ).toBe( expected );
	} );
} );
