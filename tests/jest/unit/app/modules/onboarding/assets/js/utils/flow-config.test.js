import {
	getFlowVariant,
	getOnboardingFlowConfig,
	isMcpAvailable,
	shouldShowAgentReady,
	shouldShowWebsiteTemplates,
} from '../../../../../../../../../app/modules/onboarding/assets/js/utils/flow-config';

describe( 'flow-config', () => {
	const originalConfig = global.elementorAppConfig;

	afterEach( () => {
		global.elementorAppConfig = originalConfig;
	} );

	it( 'returns defaults when flow is missing', () => {
		global.elementorAppConfig = { onboarding: {} };

		expect( getOnboardingFlowConfig() ).toEqual( {
			variant: 'existing',
			showWebsiteTemplates: true,
			showAgentReady: false,
			isMcpAvailable: false,
		} );
	} );

	it( 'returns defaults when onboarding config is missing', () => {
		global.elementorAppConfig = {};

		expect( getFlowVariant() ).toBe( 'existing' );
		expect( shouldShowWebsiteTemplates() ).toBe( true );
		expect( shouldShowAgentReady() ).toBe( false );
		expect( isMcpAvailable() ).toBe( false );
	} );

	it( 'fills missing fields with defaults', () => {
		global.elementorAppConfig = { onboarding: { flow: { showWebsiteTemplates: false } } };

		expect( getOnboardingFlowConfig() ).toEqual( {
			variant: 'existing',
			showWebsiteTemplates: false,
			showAgentReady: false,
			isMcpAvailable: false,
		} );
	} );

	it( 'reads each field', () => {
		global.elementorAppConfig = {
			onboarding: {
				flow: { variant: 'choice_after_theme', showWebsiteTemplates: false, showAgentReady: true, isMcpAvailable: true },
			},
		};

		expect( getFlowVariant() ).toBe( 'choice_after_theme' );
		expect( shouldShowWebsiteTemplates() ).toBe( false );
		expect( shouldShowAgentReady() ).toBe( true );
		expect( isMcpAvailable() ).toBe( true );
	} );

	it( 'treats only explicit booleans as overrides', () => {
		global.elementorAppConfig = { onboarding: { flow: { showWebsiteTemplates: 0, showAgentReady: 'true', isMcpAvailable: 'yes' } } };

		expect( shouldShowWebsiteTemplates() ).toBe( true );
		expect( shouldShowAgentReady() ).toBe( false );
		expect( isMcpAvailable() ).toBe( false );
	} );

	it( 'falls back to existing for an unknown variant', () => {
		global.elementorAppConfig = { onboarding: { flow: { variant: 'bogus' } } };

		expect( getFlowVariant() ).toBe( 'existing' );
	} );
} );
