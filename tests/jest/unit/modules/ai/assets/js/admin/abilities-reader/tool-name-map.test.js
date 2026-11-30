import {
	abilityNameToToolName,
	buildToolNameMap,
} from 'elementor/modules/ai/assets/js/admin/abilities-reader/tool-name-map';

describe( 'abilityNameToToolName', () => {
	it( 'maps a short ability name as namespace_ability', () => {
		expect( abilityNameToToolName( 'wporg/get-site-info' ) ).toBe( 'wporg_get-site-info' );
	} );

	it( 'uses a single underscore separator so iframe cleanToolName keeps the namespace', () => {
		const name = abilityNameToToolName( 'core/get-environment-info' );
		expect( name ).not.toContain( '__' );
		expect( name ).toBe( 'core_get-environment-info' );
	} );

	it( 'rejects names that do not match namespace/ability pattern', () => {
		expect( () => abilityNameToToolName( 'no-slash' ) ).toThrow( /Invalid ability name/ );
		expect( () => abilityNameToToolName( 'CAPS/allowed' ) ).toThrow( /Invalid ability name/ );
		expect( () => abilityNameToToolName( 'too/many/slashes' ) ).toThrow( /Invalid ability name/ );
	} );

	it( 'truncates to at most 64 chars with an FNV hash suffix when too long', () => {
		const longName = 'a-very-long-vendor-namespace-indeed/an-equally-long-ability-name-that-overflows';
		const result = abilityNameToToolName( longName );
		expect( result.length ).toBeLessThanOrEqual( 64 );
		expect( result ).toMatch( /^a-very-long-vendor-namespace-indeed_[0-9a-f]{8}$/ );
	} );

	it( 'differentiates two long names that share a prefix via the hash suffix', () => {
		const a = abilityNameToToolName( 'a-very-long-vendor-namespace-indeed/ability-one-that-overflows' );
		const b = abilityNameToToolName( 'a-very-long-vendor-namespace-indeed/ability-two-that-overflows' );
		expect( a ).not.toBe( b );
	} );
} );

describe( 'buildToolNameMap', () => {
	it( 'round-trips ability names through toToolName / toAbilityName', () => {
		const map = buildToolNameMap( [ 'wporg/get-site-info', 'acf/update-field' ] );

		expect( map.toToolName( 'wporg/get-site-info' ) ).toBe( 'wporg_get-site-info' );
		expect( map.toAbilityName( 'wporg_get-site-info' ) ).toBe( 'wporg/get-site-info' );
		expect( map.hasAbility( 'acf/update-field' ) ).toBe( true );
	} );

	it( 'skips colliding names and keeps the first mapping', () => {
		const map = buildToolNameMap( [ 'wporg/get-site-info', 'wporg/get-site-info' ] );

		expect( map.hasAbility( 'wporg/get-site-info' ) ).toBe( true );
		expect( map.entries() ).toHaveLength( 1 );
		expect( map.skipped ).toHaveLength( 1 );
		expect( map.skipped[ 0 ].abilityName ).toBe( 'wporg/get-site-info' );
		expect( map.skipped[ 0 ].reason ).toMatch( /collision/i );
	} );

	it( 'skips invalid ability names without failing the whole map', () => {
		const map = buildToolNameMap( [ 'wporg/get-site-info', 'not-valid' ] );

		expect( map.hasAbility( 'wporg/get-site-info' ) ).toBe( true );
		expect( map.hasAbility( 'not-valid' ) ).toBe( false );
		expect( map.skipped ).toEqual( [
			expect.objectContaining( { abilityName: 'not-valid' } ),
		] );
	} );
} );
