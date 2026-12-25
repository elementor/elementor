const mockDispatchEvent = jest.fn();

beforeEach( () => {
	sessionStorage.clear();
	mockDispatchEvent.mockClear();

	window.elementorCommon = {
		config: {
			editor_events: {
				can_send_events: false,
				mixpanelInstance: { isInitialized: true },
			},
		},
		eventsManager: {
			dispatchEvent: mockDispatchEvent,
			isMixpanelReady: () => true,
			trackingEnabled: false,
			enableTracking: jest.fn(),
			initializeMixpanel: jest.fn( ( callback ) => callback() ),
		},
	};
} );

afterEach( () => {
	delete window.elementorCommon;
} );

const sampleInitializedPayload = {
	interaction_type: 'load',
	target_type: 'loaded',
	target_name: 'onboarding_first_load',
	interaction_result: 'onboarding_loaded',
	target_location: 'onboarding',
};

const sampleSkipPayload = {
	interaction_type: 'click',
	target_type: 'button',
	target_name: 'skip',
	interaction_result: 'skip_step',
	target_value: '1',
	target_location: 'onboarding_navigation',
	location_l1: 'footer',
	location_l2: '1',
};

describe( 'onboarding event dispatcher', () => {
	test( 'queues payload when sending is not allowed', () => {
		const { trackEvent } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/event-dispatcher.js' );
		const { getEventQueue } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/event-queue.js' );

		trackEvent( 'core_onboarding_initialized', sampleInitializedPayload );

		expect( mockDispatchEvent ).not.toHaveBeenCalled();
		expect( getEventQueue() ).toHaveLength( 1 );
		expect( getEventQueue()[ 0 ].payload ).toMatchObject( {
			window_name: 'core_onboarding',
			target_name: 'onboarding_first_load',
		} );
	} );

	test( 'sends queued items after consent', () => {
		jest.resetModules();
		window.elementorCommon.config.editor_events.can_send_events = true;

		const { trackEvent, flushQueue } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/event-dispatcher.js' );

		trackEvent( 'core_onboarding_login_type', {
			interaction_type: 'click',
			target_type: 'button',
			target_name: 'login',
			interaction_result: 'login_option selected',
			target_value: 'connect',
			target_location: 'onboarding',
			location_l1: 'login_step',
		} );

		expect( mockDispatchEvent ).toHaveBeenCalledTimes( 1 );

		window.elementorCommon.config.editor_events.can_send_events = false;
		trackEvent( 'core_onboarding_skip_clicked', sampleSkipPayload );

		expect( mockDispatchEvent ).toHaveBeenCalledTimes( 1 );

		window.elementorCommon.config.editor_events.can_send_events = true;
		flushQueue();

		expect( mockDispatchEvent ).toHaveBeenCalledTimes( 2 );
	} );

	test( 'defers flush until async init completes and sends queued items in order once', () => {
		jest.resetModules();

		let initCallback = null;
		const dispatchOrder = [];
		mockDispatchEvent.mockImplementation( ( name ) => {
			dispatchOrder.push( name );
		} );

		window.elementorCommon.config.editor_events.can_send_events = false;
		window.elementorCommon.config.editor_events.mixpanelInstance = null;
		window.elementorCommon.eventsManager.isMixpanelReady = () => false;
		window.elementorCommon.eventsManager.trackingEnabled = false;
		window.elementorCommon.eventsManager.initializeMixpanel = jest.fn( ( callback ) => {
			initCallback = callback;
		} );

		const { trackEvent, flushQueue } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/event-dispatcher.js' );
		const { getEventQueue } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/event-queue.js' );

		trackEvent( 'core_onboarding_initialized', sampleInitializedPayload );
		trackEvent( 'core_onboarding_skip_clicked', sampleSkipPayload );

		expect( getEventQueue() ).toHaveLength( 2 );
		expect( mockDispatchEvent ).not.toHaveBeenCalled();

		window.elementorCommon.config.editor_events.can_send_events = true;
		flushQueue();

		expect( mockDispatchEvent ).not.toHaveBeenCalled();
		expect( getEventQueue() ).toHaveLength( 2 );
		expect( window.elementorCommon.eventsManager.initializeMixpanel ).toHaveBeenCalledTimes( 1 );

		window.elementorCommon.config.editor_events.mixpanelInstance = { isInitialized: true };
		window.elementorCommon.eventsManager.isMixpanelReady = () => true;
		initCallback();

		expect( window.elementorCommon.eventsManager.enableTracking ).toHaveBeenCalled();
		expect( mockDispatchEvent ).toHaveBeenCalledTimes( 2 );
		expect( dispatchOrder ).toEqual( [
			'core_onboarding_initialized',
			'core_onboarding_skip_clicked',
		] );
		expect( getEventQueue() ).toHaveLength( 0 );
	} );

	test( 'keeps queue when async init never completes', () => {
		jest.resetModules();

		window.elementorCommon.config.editor_events.can_send_events = false;
		window.elementorCommon.config.editor_events.mixpanelInstance = null;
		window.elementorCommon.eventsManager.isMixpanelReady = () => false;
		window.elementorCommon.eventsManager.initializeMixpanel = jest.fn();

		const { trackEvent, flushQueue } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/event-dispatcher.js' );
		const { getEventQueue } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/event-queue.js' );

		trackEvent( 'core_onboarding_initialized', sampleInitializedPayload );

		window.elementorCommon.config.editor_events.can_send_events = true;
		flushQueue();

		expect( window.elementorCommon.eventsManager.initializeMixpanel ).toHaveBeenCalledTimes( 1 );
		expect( mockDispatchEvent ).not.toHaveBeenCalled();
		expect( getEventQueue() ).toHaveLength( 1 );
	} );

	test( 'runs flush callback when initializeMixpanel throws and keeps queued events', () => {
		jest.resetModules();

		window.elementorCommon.config.editor_events.can_send_events = true;
		window.elementorCommon.config.editor_events.mixpanelInstance = null;
		window.elementorCommon.eventsManager.isMixpanelReady = () => false;
		window.elementorCommon.eventsManager.initializeMixpanel = jest.fn( () => {
			throw new Error( 'init failed' );
		} );

		const { trackEvent, flushQueue } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/event-dispatcher.js' );
		const { getEventQueue, STORAGE_KEY } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/event-queue.js' );

		trackEvent( 'core_onboarding_initialized', sampleInitializedPayload );

		expect( getEventQueue() ).toHaveLength( 1 );

		flushQueue();

		expect( mockDispatchEvent ).not.toHaveBeenCalled();
		expect( getEventQueue() ).toHaveLength( 1 );
		expect( sessionStorage.getItem( STORAGE_KEY ) ).toBeTruthy();
	} );

	test( 'persists still-pending events under the shared queue storage key', () => {
		jest.resetModules();

		window.elementorCommon.config.editor_events.can_send_events = true;
		window.elementorCommon.config.editor_events.mixpanelInstance = null;
		window.elementorCommon.eventsManager.isMixpanelReady = () => false;
		window.elementorCommon.eventsManager.initializeMixpanel = jest.fn( ( callback ) => callback() );

		const { trackEvent, flushQueue } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/event-dispatcher.js' );
		const { STORAGE_KEY } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/event-queue.js' );

		trackEvent( 'core_onboarding_initialized', sampleInitializedPayload );
		flushQueue();

		expect( sessionStorage.getItem( STORAGE_KEY ) ).toContain( 'core_onboarding_initialized' );
		expect( mockDispatchEvent ).not.toHaveBeenCalled();
	} );
} );

describe( 'flow_variant and transport options', () => {
	const dispatcherPath = '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/event-dispatcher.js';

	beforeEach( () => {
		jest.resetModules();
		localStorage.clear();
		window.elementorCommon.config.editor_events.can_send_events = true;
		window.elementorAppConfig = { onboarding: { flow: { variant: 'choice_after_theme' } } };
	} );

	afterEach( () => {
		delete window.elementorAppConfig;
	} );

	test( 'adds top-level flow_variant to core onboarding payloads and stores it', () => {
		const { trackEvent } = require( dispatcherPath );
		const { ONBOARDING_STORAGE_KEYS } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/storage-manager.js' );

		trackEvent( 'core_onboarding_initialized', sampleInitializedPayload );

		expect( mockDispatchEvent.mock.calls[ 0 ][ 1 ] ).toMatchObject( {
			window_name: 'core_onboarding',
			flow_variant: 'choice_after_theme',
		} );
		expect( mockDispatchEvent.mock.calls[ 0 ][ 1 ].metadata ).toBeUndefined();
		expect( localStorage.getItem( ONBOARDING_STORAGE_KEYS.FLOW_VARIANT ) ).toBe( 'choice_after_theme' );
	} );

	test( 'adds flow_variant to payloads that already carry window_name', () => {
		const { trackEvent } = require( dispatcherPath );

		trackEvent( 'core_onboarding_editor_loaded', { window_name: 'editor', target_name: 'x' } );

		expect( mockDispatchEvent.mock.calls[ 0 ][ 1 ] ).toMatchObject( {
			window_name: 'editor',
			flow_variant: 'choice_after_theme',
		} );
	} );

	test( 'reads the stored variant when outside the onboarding app', () => {
		const { trackEvent } = require( dispatcherPath );
		const { ONBOARDING_STORAGE_KEYS } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/storage-manager.js' );

		delete window.elementorAppConfig;
		localStorage.setItem( ONBOARDING_STORAGE_KEYS.FLOW_VARIANT, 'choice_after_connect' );

		trackEvent( 'core_onboarding_editor_loaded', { window_name: 'editor' } );

		expect( mockDispatchEvent.mock.calls[ 0 ][ 1 ].flow_variant ).toBe( 'choice_after_connect' );
	} );

	test( 'falls back to existing when nothing is configured or stored', () => {
		const { trackEvent } = require( dispatcherPath );

		delete window.elementorAppConfig;

		trackEvent( 'core_onboarding_editor_loaded', { window_name: 'editor' } );

		expect( mockDispatchEvent.mock.calls[ 0 ][ 1 ].flow_variant ).toBe( 'existing' );
	} );

	test( 'keeps a flow_variant set by the caller', () => {
		const { trackEvent } = require( dispatcherPath );

		trackEvent( 'core_onboarding_initialized', { ...sampleInitializedPayload, flow_variant: 'choice_after_connect' } );

		expect( mockDispatchEvent.mock.calls[ 0 ][ 1 ].flow_variant ).toBe( 'choice_after_connect' );
	} );

	test( 'queued events carry flow_variant', () => {
		const { trackEvent } = require( dispatcherPath );
		const { getEventQueue } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/event-queue.js' );

		window.elementorCommon.config.editor_events.can_send_events = false;
		trackEvent( 'core_onboarding_initialized', sampleInitializedPayload );

		expect( getEventQueue()[ 0 ].payload.flow_variant ).toBe( 'choice_after_theme' );
	} );

	test( 'passes options to eventsManager.dispatchEvent', () => {
		const { trackEvent } = require( dispatcherPath );

		trackEvent( 'core_onboarding_path_selected', sampleInitializedPayload, null, { send_immediately: true } );

		expect( mockDispatchEvent ).toHaveBeenCalledWith(
			'core_onboarding_path_selected',
			expect.any( Object ),
			{ send_immediately: true },
		);
	} );

	test( 'defaults options to an empty object', () => {
		const { trackEvent } = require( dispatcherPath );

		trackEvent( 'core_onboarding_initialized', sampleInitializedPayload );

		expect( mockDispatchEvent.mock.calls[ 0 ][ 2 ] ).toEqual( {} );
	} );

	test( 'exposes the new event names and the step-name map', () => {
		const names = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/onboarding-event-names.js' );

		expect( names.ONBOARDING_EVENTS.PATH_SELECTED ).toBe( 'core_onboarding_path_selected' );
		expect( names.ONBOARDING_EVENTS.STEP_BYPASSED ).toBe( 'core_onboarding_step_bypassed' );
		expect( names.getStepNameForPageId( 'account' ) ).toBe( 'connect' );
		expect( names.getStepNameForPageId( 'connect' ) ).toBe( 'connect' );
		expect( names.getStepNameForPageId( 'hello' ) ).toBe( 'hello_theme' );
		expect( names.getStepNameForPageId( 'choosePath' ) ).toBe( 'choose_path' );
		expect( names.getStepNameForPageId( 'chooseFeatures' ) ).toBe( 'pro_features' );
		expect( names.getStepNameForPageId( 'goodToGo' ) ).toBe( 'site_starter' );
		expect( names.getStepNameForPageId( 'unknown' ) ).toBeNull();
	} );
} );
