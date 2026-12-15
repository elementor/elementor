import {
	STEP_CHOOSE_PATH,
	getFlowSteps,
	getNextStep,
	getPrevStep,
	hasChoosePathOptions,
	isChoosePathFlow,
} from '../../../../../../../../../app/modules/onboarding/assets/js/utils/flow';

describe( 'flow', () => {
	const originalConfig = global.elementorAppConfig;

	afterEach( () => {
		global.elementorAppConfig = originalConfig;
	} );

	it( 'exposes the choose path step id', () => {
		expect( STEP_CHOOSE_PATH ).toBe( 'choosePath' );
	} );

	describe( 'getFlowSteps', () => {
		it.each( [
			[ 'existing', [ 'account', 'hello', 'chooseFeatures', 'goodToGo' ] ],
			[ 'choice_after_theme', [ 'account', 'hello', 'choosePath', 'chooseFeatures', 'goodToGo' ] ],
			[ 'choice_after_connect', [ 'account', 'choosePath', 'hello', 'chooseFeatures', 'goodToGo' ] ],
			[ 'bogus', [ 'account', 'hello', 'chooseFeatures', 'goodToGo' ] ],
		] )( 'returns the steps for %s', ( variant, expected ) => {
			expect( getFlowSteps( variant ) ).toEqual( expected );
		} );

		it( 'returns a copy that cannot change later results', () => {
			getFlowSteps( 'existing' ).push( 'extra' );

			expect( getFlowSteps( 'existing' ) ).toEqual( [ 'account', 'hello', 'chooseFeatures', 'goodToGo' ] );
		} );
	} );

	describe( 'isChoosePathFlow', () => {
		it.each( [
			[ 'existing', false ],
			[ 'choice_after_theme', true ],
			[ 'choice_after_connect', true ],
			[ 'bogus', false ],
		] )( 'returns the right value for %s', ( variant, expected ) => {
			expect( isChoosePathFlow( variant ) ).toBe( expected );
		} );
	} );

	describe( 'hasChoosePathOptions', () => {
		it.each( [
			[ true, true, true ],
			[ true, false, true ],
			[ false, true, true ],
			[ false, false, false ],
		] )( 'MCP available: %s, Agent Readiness shown: %s -> %s', ( isMcpAvailable, showAgentReady, expected ) => {
			global.elementorAppConfig = { onboarding: { flow: { isMcpAvailable, showAgentReady } } };

			expect( hasChoosePathOptions() ).toBe( expected );
		} );

		it( 'is false without a flow config', () => {
			global.elementorAppConfig = {};

			expect( hasChoosePathOptions() ).toBe( false );
		} );
	} );

	describe( 'getNextStep', () => {
		beforeEach( () => {
			global.elementorAppConfig = { onboarding: { flow: { isMcpAvailable: true, showAgentReady: false } } };
		} );

		it.each( [
			[ 'existing', 'account', 'hello', 'chooseFeatures' ],
			[ 'existing', 'hello', 'chooseFeatures', 'chooseFeatures' ],
			[ 'existing', 'chooseFeatures', 'goodToGo', 'goodToGo' ],
			[ 'existing', 'goodToGo', null, null ],
			[ 'choice_after_theme', 'account', 'hello', 'choosePath' ],
			[ 'choice_after_theme', 'hello', 'choosePath', 'choosePath' ],
			[ 'choice_after_theme', 'choosePath', 'chooseFeatures', 'chooseFeatures' ],
			[ 'choice_after_connect', 'account', 'choosePath', 'choosePath' ],
			[ 'choice_after_connect', 'choosePath', 'hello', 'chooseFeatures' ],
			[ 'choice_after_connect', 'hello', 'chooseFeatures', 'chooseFeatures' ],
			[ 'existing', 'siteName', null, null ],
			[ 'choice_after_theme', 'siteName', null, null ],
			[ 'choice_after_connect', 'siteName', null, null ],
		] )( '%s: after %s -> %s (hello inactive), %s (hello active)', ( variant, pageId, inactive, active ) => {
			expect( getNextStep( pageId, { isHelloThemeActivated: false }, variant ) ).toBe( inactive );
			expect( getNextStep( pageId, { isHelloThemeActivated: true }, variant ) ).toBe( active );
		} );

		it.each( [
			[ 'existing', 'account', 'hello', 'chooseFeatures' ],
			[ 'choice_after_theme', 'account', 'hello', 'chooseFeatures' ],
			[ 'choice_after_theme', 'hello', 'chooseFeatures', 'chooseFeatures' ],
			[ 'choice_after_connect', 'account', 'hello', 'chooseFeatures' ],
			[ 'choice_after_connect', 'hello', 'chooseFeatures', 'chooseFeatures' ],
			[ 'choice_after_connect', 'choosePath', 'hello', 'chooseFeatures' ],
		] )( 'without Choose Path options, %s: after %s -> %s (hello inactive), %s (hello active)', ( variant, pageId, inactive, active ) => {
			global.elementorAppConfig = { onboarding: { flow: { isMcpAvailable: false, showAgentReady: false } } };

			expect( getNextStep( pageId, { isHelloThemeActivated: false }, variant ) ).toBe( inactive );
			expect( getNextStep( pageId, { isHelloThemeActivated: true }, variant ) ).toBe( active );
		} );

		it( 'keeps Choose Path when only Agent Readiness is shown', () => {
			global.elementorAppConfig = { onboarding: { flow: { isMcpAvailable: false, showAgentReady: true } } };

			expect( getNextStep( 'account', { isHelloThemeActivated: false }, 'choice_after_connect' ) ).toBe( 'choosePath' );
			expect( getNextStep( 'hello', { isHelloThemeActivated: false }, 'choice_after_theme' ) ).toBe( 'choosePath' );
		} );

		it( 'uses the configured variant by default', () => {
			global.elementorAppConfig = { onboarding: { flow: { variant: 'choice_after_connect', isMcpAvailable: true } } };

			expect( getNextStep( 'account', { isHelloThemeActivated: false } ) ).toBe( 'choosePath' );
		} );
	} );

	describe( 'getPrevStep', () => {
		const notInstalled = { isHelloThemeActivated: false },
			activeAtStart = { isHelloThemeActivated: true, helloInstalledInSession: false },
			installedInSession = { isHelloThemeActivated: true, helloInstalledInSession: true };

		// Columns: variant, pageId, then expected for [not installed, active at start, installed this session].
		it.each( [
			[ 'choice_after_theme', 'hello', 'account', 'account', 'account' ],
			[ 'choice_after_theme', 'choosePath', 'hello', 'account', 'hello' ],
			[ 'choice_after_theme', 'chooseFeatures', 'choosePath', 'choosePath', 'choosePath' ],
			[ 'choice_after_theme', 'goodToGo', 'chooseFeatures', 'chooseFeatures', 'chooseFeatures' ],
			[ 'choice_after_connect', 'choosePath', 'account', 'account', 'account' ],
			[ 'choice_after_connect', 'hello', 'choosePath', 'choosePath', 'choosePath' ],
			[ 'choice_after_connect', 'chooseFeatures', 'hello', 'choosePath', 'hello' ],
			[ 'choice_after_connect', 'goodToGo', 'chooseFeatures', 'chooseFeatures', 'chooseFeatures' ],
		] )( 'with Choose Path options, %s: before %s -> %s (hello not installed), %s (hello active at start), %s (hello installed this session)', ( variant, pageId, fresh, active, installed ) => {
			global.elementorAppConfig = { onboarding: { flow: { isMcpAvailable: true, showAgentReady: false } } };

			expect( getPrevStep( pageId, notInstalled, variant ) ).toBe( fresh );
			expect( getPrevStep( pageId, activeAtStart, variant ) ).toBe( active );
			expect( getPrevStep( pageId, installedInSession, variant ) ).toBe( installed );
		} );

		it.each( [
			[ 'choice_after_theme', 'hello', 'account', 'account', 'account' ],
			[ 'choice_after_theme', 'chooseFeatures', 'hello', 'account', 'hello' ],
			[ 'choice_after_theme', 'goodToGo', 'chooseFeatures', 'chooseFeatures', 'chooseFeatures' ],
			[ 'choice_after_connect', 'hello', 'account', 'account', 'account' ],
			[ 'choice_after_connect', 'chooseFeatures', 'hello', 'account', 'hello' ],
			[ 'choice_after_connect', 'goodToGo', 'chooseFeatures', 'chooseFeatures', 'chooseFeatures' ],
		] )( 'without Choose Path options, %s: before %s -> %s (hello not installed), %s (hello active at start), %s (hello installed this session)', ( variant, pageId, fresh, active, installed ) => {
			global.elementorAppConfig = { onboarding: { flow: { isMcpAvailable: false, showAgentReady: false } } };

			expect( getPrevStep( pageId, notInstalled, variant ) ).toBe( fresh );
			expect( getPrevStep( pageId, activeAtStart, variant ) ).toBe( active );
			expect( getPrevStep( pageId, installedInSession, variant ) ).toBe( installed );
		} );

		it.each( [
			[ 'account' ],
			[ 'hello' ],
			[ 'chooseFeatures' ],
			[ 'goodToGo' ],
		] )( 'never goes back from %s in the existing variant', ( pageId ) => {
			global.elementorAppConfig = { onboarding: { flow: { isMcpAvailable: true, showAgentReady: true } } };

			expect( getPrevStep( pageId, notInstalled, 'existing' ) ).toBeNull();
			expect( getPrevStep( pageId, installedInSession, 'existing' ) ).toBeNull();
		} );

		it.each( [
			[ 'existing' ],
			[ 'choice_after_theme' ],
			[ 'choice_after_connect' ],
		] )( '%s: returns null from the first step and for a page outside the flow', ( variant ) => {
			global.elementorAppConfig = { onboarding: { flow: { isMcpAvailable: true, showAgentReady: false } } };

			expect( getPrevStep( 'account', notInstalled, variant ) ).toBeNull();
			expect( getPrevStep( 'siteName', notInstalled, variant ) ).toBeNull();
		} );

		it( 'keeps Choose Path as a destination when only Agent Readiness is shown', () => {
			global.elementorAppConfig = { onboarding: { flow: { isMcpAvailable: false, showAgentReady: true } } };

			expect( getPrevStep( 'chooseFeatures', activeAtStart, 'choice_after_theme' ) ).toBe( 'choosePath' );
			expect( getPrevStep( 'hello', notInstalled, 'choice_after_connect' ) ).toBe( 'choosePath' );
		} );

		it( 'uses the configured variant by default', () => {
			global.elementorAppConfig = { onboarding: { flow: { variant: 'choice_after_connect', isMcpAvailable: true } } };

			expect( getPrevStep( 'hello', notInstalled ) ).toBe( 'choosePath' );
		} );
	} );
} );
