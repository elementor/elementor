import { getCoreVersion, isWidgetNew } from '../is-widget-new';

describe( 'isWidgetNew', () => {
	it( 'should be false when new_until_version is empty or missing', () => {
		// Act & Assert.
		expect( isWidgetNew( '', '4.5.0' ) ).toBe( false );
		expect( isWidgetNew( undefined, '4.5.0' ) ).toBe( false );
	} );

	it( 'should be false when the current version is unknown', () => {
		// Act & Assert.
		expect( isWidgetNew( '4.5', undefined ) ).toBe( false );
		expect( isWidgetNew( '4.5', '' ) ).toBe( false );
	} );

	it( 'should be true on the same major.minor, ignoring the patch', () => {
		// Act & Assert.
		expect( isWidgetNew( '4.5', '4.5.0' ) ).toBe( true );
		expect( isWidgetNew( '4.5', '4.5.1' ) ).toBe( true );
		expect( isWidgetNew( '4.5', '4.5.9' ) ).toBe( true );
	} );

	it( 'should be true when the current version is older than new_until_version', () => {
		// Act & Assert.
		expect( isWidgetNew( '4.5', '4.4.2' ) ).toBe( true );
		expect( isWidgetNew( '4.5', '3.0.0' ) ).toBe( true );
		expect( isWidgetNew( '5.0', '4.9.0' ) ).toBe( true );
	} );

	it( 'should be false when the current version is newer than new_until_version', () => {
		// Act & Assert.
		expect( isWidgetNew( '4.4', '4.5.0' ) ).toBe( false );
		expect( isWidgetNew( '4.3', '4.10.0' ) ).toBe( false );
		expect( isWidgetNew( '4.3', '5.0.0' ) ).toBe( false );
	} );

	it( 'should be false for malformed versions', () => {
		// Act & Assert.
		expect( isWidgetNew( 'next', '4.5.0' ) ).toBe( false );
		expect( isWidgetNew( '4.5', 'dev' ) ).toBe( false );
	} );
} );

describe( 'getCoreVersion', () => {
	afterEach( () => {
		delete ( window as { elementor?: unknown } ).elementor;
	} );

	it( 'should read the version from elementor.config', () => {
		// Arrange.
		( window as unknown as { elementor: unknown } ).elementor = { config: { version: '4.5.0' } };

		// Act & Assert.
		expect( getCoreVersion() ).toBe( '4.5.0' );
	} );

	it( 'should be undefined when elementor is not available', () => {
		// Act & Assert.
		expect( getCoreVersion() ).toBeUndefined();
	} );
} );
