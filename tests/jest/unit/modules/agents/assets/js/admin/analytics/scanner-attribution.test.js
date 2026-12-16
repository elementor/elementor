import { getScannerAttribution } from 'elementor/modules/agents/assets/js/admin/analytics/scanner-attribution';

const AGENT_ACCESS_REFERRER = 'https://example.com/wp-admin/admin.php?page=elementor-agent-access';
const ONBOARDING_SEARCH = '?page=elementor-agents-ready&source=onboarding&flow_variant=choice_after_connect';

describe( 'getScannerAttribution', () => {
	afterEach( () => {
		window.history.pushState( {}, '', '/' );
		delete document.referrer;
	} );

	it( 'attributes a scanner opened from onboarding to onboarding, even with an Agent Access referrer', () => {
		// Act
		const attribution = getScannerAttribution( { search: ONBOARDING_SEARCH, referrer: AGENT_ACCESS_REFERRER } );

		// Assert
		expect( attribution ).toEqual( { source: 'onboarding', flowVariant: 'choice_after_connect' } );
	} );

	it( 'attributes a scanner opened from Agent Access to agent_access', () => {
		// Act
		const attribution = getScannerAttribution( { search: '?page=elementor-agents-ready', referrer: AGENT_ACCESS_REFERRER } );

		// Assert
		expect( attribution ).toEqual( { source: 'agent_access', flowVariant: null } );
	} );

	it.each( [
		[ 'no referrer', '' ],
		[ 'another admin page', 'https://example.com/wp-admin/index.php' ],
		[ 'a missing referrer', undefined ],
	] )( 'attributes a scanner with %s to direct', ( _label, referrer ) => {
		// Act
		const attribution = getScannerAttribution( { search: '?page=elementor-agents-ready&source=menu', referrer } );

		// Assert
		expect( attribution.source ).toBe( 'direct' );
	} );

	it.each( [
		[ 'choice_after_theme', 'choice_after_theme' ],
		[ 'choice_after_connect', 'choice_after_connect' ],
		[ 'existing', null ],
		[ 'something_else', null ],
		[ '', null ],
	] )( 'maps flow_variant=%s to %s', ( flowVariant, expected ) => {
		// Act
		const attribution = getScannerAttribution( {
			search: `?page=elementor-agents-ready&source=onboarding&flow_variant=${ flowVariant }`,
			referrer: '',
		} );

		// Assert
		expect( attribution.flowVariant ).toBe( expected );
	} );

	it( 'has no flow variant when the URL has none', () => {
		// Act
		const attribution = getScannerAttribution( { search: '?page=elementor-agents-ready&source=onboarding', referrer: '' } );

		// Assert
		expect( attribution ).toEqual( { source: 'onboarding', flowVariant: null } );
	} );

	it( 'reads the current URL by default', () => {
		// Arrange
		window.history.pushState( {}, '', `/wp-admin/admin.php${ ONBOARDING_SEARCH }` );

		// Act
		const attribution = getScannerAttribution();

		// Assert
		expect( attribution ).toEqual( { source: 'onboarding', flowVariant: 'choice_after_connect' } );
	} );

	it( 'reads the current referrer by default', () => {
		// Arrange
		window.history.pushState( {}, '', '/wp-admin/admin.php?page=elementor-agents-ready' );
		Object.defineProperty( document, 'referrer', { value: AGENT_ACCESS_REFERRER, configurable: true } );

		// Act
		const attribution = getScannerAttribution();

		// Assert
		expect( attribution ).toEqual( { source: 'agent_access', flowVariant: null } );
	} );
} );
