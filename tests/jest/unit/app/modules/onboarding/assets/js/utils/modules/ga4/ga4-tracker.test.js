const TRACKER = 'elementor/app/modules/onboarding/assets/js/utils/modules/ga4/ga4-tracker';

let mockSendEvent;
let mockGetFlowVariant;
let mockGetNextStep;
let mockGetPrevStep;

jest.mock( 'elementor/app/modules/onboarding/assets/js/utils/modules/ga4/ga4-client', () => ( {
	__esModule: true,
	isGa4Enabled: () => true,
	sendEvent: ( ...args ) => mockSendEvent( ...args ),
} ) );

jest.mock( 'elementor/app/modules/onboarding/assets/js/utils/flow-config', () => ( {
	__esModule: true,
	getFlowVariant: () => mockGetFlowVariant(),
} ) );

jest.mock( 'elementor/app/modules/onboarding/assets/js/utils/flow', () => ( {
	__esModule: true,
	getNextStep: ( ...args ) => mockGetNextStep( ...args ),
	getPrevStep: ( ...args ) => mockGetPrevStep( ...args ),
} ) );

describe( 'Onboarding GA4 tracker', () => {
	beforeEach( () => {
		jest.resetModules();
		if ( 'undefined' !== typeof sessionStorage ) {
			sessionStorage.clear();
		}
		mockSendEvent = jest.fn( () => true );
		mockGetFlowVariant = jest.fn( () => 'existing' );
		mockGetNextStep = jest.fn();
		mockGetPrevStep = jest.fn();
	} );

	function lastParams() {
		return mockSendEvent.mock.calls[ mockSendEvent.mock.calls.length - 1 ][ 1 ];
	}

	it( 'resolves step and step_name for a numbered page', () => {
		const { resolveStepContext } = require( TRACKER );

		expect( resolveStepContext( 'hello' ) ).toMatchObject( { step: 2, step_name: 'hello theme' } );
	} );

	it( 'resolves Choose Path to step 1.5 after connect', () => {
		mockGetFlowVariant.mockReturnValue( 'choice_after_connect' );
		const { resolveStepContext } = require( TRACKER );

		expect( resolveStepContext( 'choosePath' ) ).toMatchObject( {
			step: '1.5',
			step_name: 'choose path',
			flow_variant: 'choice after connect',
		} );
	} );

	it( 'resolves Choose Path to step 2.5 after theme', () => {
		mockGetFlowVariant.mockReturnValue( 'choice_after_theme' );
		const { resolveStepContext } = require( TRACKER );

		expect( resolveStepContext( 'choosePath' ) ).toMatchObject( { step: '2.5', flow_variant: 'choice after theme' } );
	} );

	it( 'trackClick fills step/step_name/section and omits flow_variant unless requested', () => {
		const { trackClick } = require( TRACKER );

		trackClick( 'account', { type: 'ui', element_name: 'skip', outcome: 'skip to hello theme' } );

		const params = lastParams();
		expect( params ).toMatchObject( {
			type: 'ui',
			section: 'elementor account',
			element_name: 'skip',
			outcome: 'skip to hello theme',
			step: 1,
			step_name: 'elementor account',
		} );
		expect( params.flow_variant ).toBeUndefined();
	} );

	it( 'trackClick adds flow_variant when includeFlowVariant is set', () => {
		mockGetFlowVariant.mockReturnValue( 'choice_after_connect' );
		const { trackClick } = require( TRACKER );

		trackClick( 'hello', { element_name: 'skip', includeFlowVariant: true } );

		expect( lastParams().flow_variant ).toBe( 'choice after connect' );
	} );

	it( 'trackClick passes through level_1 and additional_description', () => {
		const { trackClick } = require( TRACKER );

		trackClick( 'chooseFeatures', {
			type: 'cta',
			element_name: 'upgrade now',
			level_1: 'advanced',
			additional_description: 'popup builder, dynamic content',
		} );

		expect( lastParams() ).toMatchObject( {
			level_1: 'advanced',
			additional_description: 'popup builder, dynamic content',
		} );
	} );

	it( 'trackPageView builds page_location from the step route, not the live hash', () => {
		const { trackPageView } = require( TRACKER );

		expect( trackPageView( 1 ) ).toBe( true );

		const params = lastParams();
		expect( params ).toMatchObject( {
			type: 'view',
			step: 1,
			step_name: 'elementor account',
			page_url_raw: '#onboarding/account',
		} );
		expect( params.page_location.endsWith( '#onboarding/account' ) ).toBe( true );
	} );

	it( 'trackPageView sends only one page_view per step per session', () => {
		const { trackPageView } = require( TRACKER );

		expect( trackPageView( 2 ) ).toBe( true );
		expect( trackPageView( 2 ) ).toBe( false );
		expect( mockSendEvent ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'skipOutcome maps the next step to its section, or dashboard at the end', () => {
		const { skipOutcome } = require( TRACKER );

		mockGetNextStep.mockReturnValue( 'chooseFeatures' );
		expect( skipOutcome( 'hello', {} ) ).toBe( 'skip to choose features' );

		mockGetNextStep.mockReturnValue( null );
		expect( skipOutcome( 'goodToGo', {} ) ).toBe( 'skip to dashboard' );
	} );

	it( 'backOutcome maps the previous step to its section, or null when there is none', () => {
		const { backOutcome } = require( TRACKER );

		mockGetPrevStep.mockReturnValue( 'account' );
		expect( backOutcome( 'hello', {} ) ).toBe( 'back to elementor account' );

		mockGetPrevStep.mockReturnValue( null );
		expect( backOutcome( 'account', {} ) ).toBeNull();
	} );

	it( 'trackChoosePathView sends a page_view with step and flow_variant, and no-ops for the existing flow', () => {
		mockGetFlowVariant.mockReturnValue( 'choice_after_theme' );
		let tracker = require( TRACKER );

		expect( tracker.trackChoosePathView() ).toBe( true );
		expect( lastParams() ).toMatchObject( {
			type: 'view',
			section: 'choose path',
			step: '2.5',
			step_name: 'choose path',
			flow_variant: 'choice after theme',
			page_url_raw: '#onboarding/choosePath',
		} );

		jest.resetModules();
		mockSendEvent = jest.fn( () => true );
		mockGetFlowVariant = jest.fn( () => 'existing' );
		tracker = require( TRACKER );

		expect( tracker.trackChoosePathView() ).toBe( false );
		expect( mockSendEvent ).not.toHaveBeenCalled();
	} );
} );
