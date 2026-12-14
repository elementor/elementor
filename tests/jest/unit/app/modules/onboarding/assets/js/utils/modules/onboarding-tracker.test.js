const mockDispatchEvent = jest.fn( () => true );

beforeEach( () => {
	sessionStorage.clear();
	localStorage.clear();
	mockDispatchEvent.mockClear();

	window.elementorCommon = {
		config: {
			editor_events: {
				can_send_events: false,
				mixpanelInstance: { isInitialized: true },
			},
			library_connect: {
				is_connected: false,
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

	window.elementorAppConfig = {
		onboarding: {
			isExperiment101Enabled: false,
			isExperiment201Enabled: false,
			isExperiment202Enabled: false,
			isExperiment401Enabled: false,
			isExperiment402Enabled: false,
		},
	};
} );

afterEach( () => {
	delete window.elementorCommon;
	delete window.elementorAppConfig;
	jest.resetModules();
} );

describe( 'onboarding tracker', () => {
	test( 'queues initialized on load', () => {
		const tracker = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/onboarding-tracker.js' ).default;
		const { getEventQueue } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/event-queue.js' );

		tracker.initiateCoreOnboarding();

		expect( getEventQueue().some( ( item ) => 'core_onboarding_initialized' === item.name ) ).toBe( true );
		expect( mockDispatchEvent ).not.toHaveBeenCalled();
	} );

	test( 'sends queued items after connect success', () => {
		const tracker = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/onboarding-tracker.js' ).default;

		tracker.initiateCoreOnboarding();
		tracker.sendEventOrStore( 'STEP1_CLICKED_CONNECT', { currentStep: 1 } );

		window.elementorCommon.config.editor_events.can_send_events = true;
		tracker.sendConnectionSuccessEvents( {
			tracking_opted_in: true,
			access_tier: 'free',
		} );

		expect( mockDispatchEvent.mock.calls.some( ( call ) => 'core_onboarding_connect' === call[ 0 ] ) ).toBe( true );
		expect( mockDispatchEvent.mock.calls.some( ( call ) => 'core_onboarding_initialized' === call[ 0 ] ) ).toBe( true );
	} );

	test( 'does not send when never opted in', () => {
		const tracker = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/onboarding-tracker.js' ).default;

		tracker.initiateCoreOnboarding();
		tracker.onStepLoad( 2 );
		tracker.sendThemeInstalled( 'hello' );

		expect( mockDispatchEvent ).not.toHaveBeenCalled();
	} );

	test( 'does not mark experiment started when dispatch is not ready', () => {
		window.elementorAppConfig.onboarding.isExperiment101Enabled = true;
		window.elementorCommon.config.editor_events.can_send_events = true;
		window.elementorCommon.config.editor_events.mixpanelInstance = null;
		window.elementorCommon.eventsManager.isMixpanelReady = () => false;

		const tracker = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/onboarding-tracker.js' ).default;
		const { ONBOARDING_STORAGE_KEYS } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/onboarding-tracker.js' );
		const StorageManager = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/storage-manager.js' ).default;

		tracker.sendExperimentStarted( 101 );

		expect( mockDispatchEvent ).not.toHaveBeenCalled();
		expect( StorageManager.exists( ONBOARDING_STORAGE_KEYS.EXPERIMENT101_STARTED ) ).toBe( false );
		expect( StorageManager.getArray( ONBOARDING_STORAGE_KEYS.PENDING_EXPERIMENT_DATA ) ).toHaveLength( 1 );
	} );

	test( 'flushes queued onboarding events before stored experiment events', () => {
		jest.resetModules();

		let initCallback = null;
		const dispatchOrder = [];
		mockDispatchEvent.mockImplementation( ( name ) => {
			dispatchOrder.push( name );
			return true;
		} );

		window.elementorCommon.config.editor_events.can_send_events = false;
		window.elementorCommon.config.editor_events.mixpanelInstance = null;
		window.elementorCommon.eventsManager.isMixpanelReady = () => false;
		window.elementorCommon.eventsManager.initializeMixpanel = jest.fn( ( callback ) => {
			initCallback = callback;
		} );
		window.elementorAppConfig.onboarding.isExperiment101Enabled = true;

		const tracker = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/onboarding-tracker.js' ).default;
		const { ONBOARDING_STORAGE_KEYS } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/onboarding-tracker.js' );
		const StorageManager = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/storage-manager.js' ).default;

		tracker.initiateCoreOnboarding();
		tracker.sendExperimentStarted( 101 );

		window.elementorCommon.config.editor_events.can_send_events = true;
		tracker.sendConnectionSuccessEvents( {
			tracking_opted_in: true,
			access_tier: 'free',
		} );

		expect( mockDispatchEvent ).not.toHaveBeenCalled();

		window.elementorCommon.config.editor_events.mixpanelInstance = { isInitialized: true };
		window.elementorCommon.eventsManager.isMixpanelReady = () => true;
		initCallback();

		expect( dispatchOrder.indexOf( 'core_onboarding_initialized' ) ).toBeLessThan(
			dispatchOrder.indexOf( '$experiment_started' ),
		);
		expect( StorageManager.exists( ONBOARDING_STORAGE_KEYS.EXPERIMENT101_STARTED ) ).toBe( true );
	} );

	test( 'does not throw for the choosePath step', () => {
		const tracker = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/onboarding-tracker.js' ).default;

		expect( tracker.getStepNumber( 'choosePath' ) ).toBeNull();
		expect( () => tracker.sendExitButtonEvent( 'choosePath' ) ).not.toThrow();
		expect( () => tracker.trackStepAction( null, 'skipped' ) ).not.toThrow();
		expect( () => tracker.sendStepEndState( null ) ).not.toThrow();
		expect( () => tracker.sendEventOrStore( 'SKIP', { currentStep: null } ) ).not.toThrow();
	} );

	test( 'reports choose_path as the location for skip, exit and summary on choosePath', () => {
		const tracker = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/onboarding-tracker.js' ).default;
		const { getEventQueue } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/event-queue.js' );

		tracker.trackSkipClicked( 'choosePath' );
		const queue = getEventQueue();
		const skip = queue.find( ( item ) => 'core_onboarding_skip_clicked' === item.name );

		expect( skip.payload ).toMatchObject( { target_value: 'choose_path', location_l2: 'choose_path' } );

		tracker.sendExitButtonEvent( 'choosePath' );
		const all = JSON.stringify( getEventQueue() );

		expect( all ).not.toContain( '"null"' );
	} );

	test( 'exit on choosePath sends choose_path in the exit event and the summary', () => {
		window.elementorCommon.config.editor_events.can_send_events = true;
		const tracker = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/onboarding-tracker.js' ).default;

		tracker.sendExitButtonEvent( 'choosePath' );

		const sent = mockDispatchEvent.mock.calls.map( ( [ name, payload ] ) => ( { name, payload } ) );
		const exit = sent.find( ( e ) => 'core_onboarding_exit_clicked' === e.name );
		const summary = sent.find( ( e ) => 'core_onboarding_summary' === e.name );

		expect( exit.payload ).toMatchObject( { target_value: 'choose_path', location_l2: 'choose_path' } );
		expect( summary.payload.location_l2 ).toBe( 'choose_path' );
		expect( exit.payload.flow_variant ).toBe( 'existing' );
	} );

	test( 'keeps numeric locations for steps 1 to 4', () => {
		const tracker = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/onboarding-tracker.js' ).default;

		expect( tracker.getStepLocation( 1 ) ).toBe( '1' );
		expect( tracker.getStepLocation( 'hello' ) ).toBe( '2' );
		expect( tracker.getStepLocation( 'goodToGo' ) ).toBe( '4' );
		expect( tracker.getStepLocation( 'choosePath' ) ).toBe( 'choose_path' );
	} );

	describe( 'choose path tracking', () => {
		const trackerPath = '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/onboarding-tracker.js';
		const loadTracker = ( flow = {} ) => {
			window.elementorAppConfig.onboarding.flow = { variant: 'choice_after_theme', ...flow };
			window.elementorCommon.config.editor_events.can_send_events = true;
			return require( trackerPath ).default;
		};
		const sentEvents = () => mockDispatchEvent.mock.calls.map( ( [ name, payload, options ] ) => ( { name, payload, options } ) );
		const sent = ( name ) => sentEvents().filter( ( e ) => name === e.name );

		test( 'view metadata with Hello shown in choice_after_theme', () => {
			const tracker = loadTracker( { isMcpAvailable: true, showAgentReady: true } );

			tracker.trackChoosePathViewed( { isHelloThemeActivated: false } );

			const [ view ] = sent( 'core_onboarding_step_viewed' );

			expect( view.payload ).toMatchObject( {
				interaction_type: 'step_load',
				target_type: 'loaded',
				target_name: 'choose_path',
				target_value: 'choose_path',
				location_l1: 'choose_path',
				interaction_result: 'step_load',
				target_location: 'onboarding',
				interaction_description: 'onboarding step loaded',
				flow_variant: 'choice_after_theme',
			} );
			expect( view.payload.metadata ).toEqual( {
				preceding_step: 'hello_theme',
				options_displayed: [ 'connect_ai_tool', 'agent_ready', 'continue_setup' ],
				show_agent_ready: true,
				mcp_available: true,
				is_revisit: false,
			} );
		} );

		test( 'preceding_step is connect when Hello was auto-skipped', () => {
			const tracker = loadTracker();

			tracker.trackChoosePathViewed( { isHelloThemeActivated: true, helloInstalledInSession: false } );

			expect( sent( 'core_onboarding_step_viewed' )[ 0 ].payload.metadata.preceding_step ).toBe( 'connect' );
		} );

		test( 'preceding_step is connect in choice_after_connect', () => {
			const tracker = loadTracker( { variant: 'choice_after_connect' } );

			tracker.trackChoosePathViewed( { isHelloThemeActivated: false } );

			expect( sent( 'core_onboarding_step_viewed' )[ 0 ].payload.metadata.preceding_step ).toBe( 'connect' );
		} );

		test( 'options_displayed lists only visible cards', () => {
			let tracker = loadTracker( { isMcpAvailable: true, showAgentReady: false } );
			tracker.trackChoosePathViewed( {} );
			expect( sent( 'core_onboarding_step_viewed' )[ 0 ].payload.metadata.options_displayed ).toEqual( [ 'connect_ai_tool', 'continue_setup' ] );

			mockDispatchEvent.mockClear();
			jest.resetModules();
			tracker = loadTracker( { isMcpAvailable: false, showAgentReady: true } );
			tracker.trackChoosePathViewed( {} );
			expect( sent( 'core_onboarding_step_viewed' )[ 0 ].payload.metadata ).toMatchObject( {
				options_displayed: [ 'agent_ready', 'continue_setup' ],
				show_agent_ready: true,
				mcp_available: false,
			} );
		} );

		test( 'is_revisit is true once after markChoosePathRevisit, then false', () => {
			const tracker = loadTracker();

			tracker.trackChoosePathViewed( {} );
			tracker.markChoosePathRevisit();
			tracker.trackChoosePathViewed( {} );
			tracker.trackChoosePathViewed( {} );

			expect( sent( 'core_onboarding_step_viewed' ).map( ( e ) => e.payload.metadata.is_revisit ) ).toEqual( [ false, true, false ] );
		} );

		test.each( [
			[ 'connect_ai_tool', 'mcp', true ],
			[ 'agent_ready', 'agent_readiness', true ],
			[ 'continue_setup', 'pro_features', false ],
		] )( 'path_selected for %s', ( path, destination, isHandoff ) => {
			const tracker = loadTracker( { isMcpAvailable: true, showAgentReady: true } );
			const { ONBOARDING_STORAGE_KEYS } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/storage-manager.js' );

			tracker.trackPathSelected( path, 'chooseFeatures', { transport: 'sendBeacon' } );

			const [ event ] = sent( 'core_onboarding_path_selected' );

			expect( event.payload ).toMatchObject( {
				interaction_type: 'click',
				target_type: 'card',
				target_name: path,
				target_value: path,
				interaction_result: 'path_selected',
				target_location: 'onboarding',
				location_l1: 'choose_path',
			} );
			expect( event.payload.metadata ).toEqual( {
				selected_path: path,
				destination,
				is_handoff: isHandoff,
				options_displayed: [ 'connect_ai_tool', 'agent_ready', 'continue_setup' ],
				show_agent_ready: true,
				mcp_available: true,
			} );
			expect( event.options ).toEqual( { transport: 'sendBeacon' } );
			expect( localStorage.getItem( ONBOARDING_STORAGE_KEYS.CHOOSE_PATH_SELECTED ) ).toBe( path );
		} );

		test( 'handoff sends path_selected and summary without exit_clicked', () => {
			const tracker = loadTracker( { isMcpAvailable: true } );

			tracker.trackChoosePathHandoff( 'connect_ai_tool', { transport: 'sendBeacon' } );

			const names = sentEvents().map( ( e ) => e.name );

			expect( names ).toEqual( [ 'core_onboarding_path_selected', 'core_onboarding_summary' ] );
			expect( names ).not.toContain( 'core_onboarding_exit_clicked' );
			expect( sentEvents().map( ( e ) => e.options ) ).toEqual( [ { transport: 'sendBeacon' }, { transport: 'sendBeacon' } ] );

			const summary = sent( 'core_onboarding_summary' )[ 0 ].payload;

			expect( summary.location_l2 ).toBe( 'choose_path' );
			expect( summary.metadata.summary.slice( 4 ) ).toEqual( [
				{ key: 'selected_path', value: 'connect_ai_tool' },
				{ key: 'handoff', value: 'mcp' },
			] );
		} );

		test( 'summary entries for stored path, cleared path and none', () => {
			const tracker = loadTracker();

			expect( tracker.buildSummaryMetadata().slice( 0, 4 ).map( ( e ) => e.key ) ).toEqual( [ 'login_type', 'connect', 'site_starter', 'steps_completed' ] );
			expect( tracker.buildSummaryMetadata().slice( 4 ) ).toEqual( [
				{ key: 'selected_path', value: null },
				{ key: 'handoff', value: 'none' },
			] );

			tracker.trackPathSelected( 'agent_ready', null );
			expect( tracker.buildSummaryMetadata().slice( 4 ) ).toEqual( [
				{ key: 'selected_path', value: 'agent_ready' },
				{ key: 'handoff', value: 'agent_readiness' },
			] );

			tracker.trackPathSelected( 'continue_setup', 'chooseFeatures' );
			expect( tracker.buildSummaryMetadata()[ 5 ] ).toEqual( { key: 'handoff', value: 'none' } );

			tracker.clearSelectedPath();
			expect( tracker.buildSummaryMetadata().slice( 4 ) ).toEqual( [
				{ key: 'selected_path', value: null },
				{ key: 'handoff', value: 'none' },
			] );
		} );

		test( 'bypass is sent once per session and clears the selected path', () => {
			const tracker = loadTracker();

			tracker.trackPathSelected( 'continue_setup', 'chooseFeatures' );
			tracker.trackChoosePathBypassed( 'chooseFeatures' );
			tracker.trackChoosePathBypassed( 'chooseFeatures' );

			const events = sent( 'core_onboarding_step_bypassed' );

			expect( events ).toHaveLength( 1 );
			expect( events[ 0 ].payload ).toMatchObject( {
				interaction_type: 'auto',
				target_type: 'step',
				target_name: 'choose_path',
				target_value: 'choose_path',
				interaction_result: 'step_bypassed',
				target_location: 'onboarding',
				location_l1: 'choose_path',
				metadata: {
					reason: 'no_options',
					mcp_available: false,
					show_agent_ready: false,
					destination: 'pro_features',
				},
			} );
			expect( tracker.buildSummaryMetadata()[ 4 ] ).toEqual( { key: 'selected_path', value: null } );
		} );

		test.each( [
			[ 'choice_after_connect', 'account', 'hello', 'hello_theme' ],
			[ 'choice_after_connect', 'account', 'chooseFeatures', 'pro_features' ],
			[ 'choice_after_theme', 'hello', 'chooseFeatures', 'pro_features' ],
			[ 'choice_after_theme', 'account', 'chooseFeatures', 'pro_features' ],
		] )( 'trackBypassIfNeeded sends once for a forward jump over a bypassed choose path (%s %s -> %s)', ( variant, from, to, destination ) => {
			const tracker = loadTracker( { variant, isMcpAvailable: false, showAgentReady: false } );

			tracker.trackBypassIfNeeded( from, to );
			tracker.trackBypassIfNeeded( from, to );

			const events = sent( 'core_onboarding_step_bypassed' );

			expect( events ).toHaveLength( 1 );
			expect( events[ 0 ].payload.metadata.destination ).toBe( destination );
		} );

		test.each( [
			[ 'options exist', 'choice_after_theme', 'hello', 'chooseFeatures', { isMcpAvailable: true } ],
			[ 'existing variant', 'existing', 'hello', 'chooseFeatures', { isMcpAvailable: false } ],
			[ 'not crossing choose path', 'choice_after_theme', 'account', 'hello', { isMcpAvailable: false } ],
		] )( 'trackBypassIfNeeded stays silent: %s', ( label, variant, from, to, flow ) => {
			const tracker = loadTracker( { variant, ...flow } );

			tracker.trackBypassIfNeeded( from, to );

			expect( sent( 'core_onboarding_step_bypassed' ) ).toHaveLength( 0 );
		} );

		test( 'back click carries from and to steps', () => {
			const tracker = loadTracker();

			tracker.trackBackClicked( 'chooseFeatures', 'choosePath' );
			tracker.trackBackClicked( 'choosePath', 'hello' );
			tracker.trackBackClicked( 3 );

			const [ first, second, third ] = sent( 'core_onboarding_back_clicked' ).map( ( e ) => e.payload );

			expect( first ).toMatchObject( { target_value: '3', location_l2: '3', metadata: { from_step: 'pro_features', to_step: 'choose_path' } } );
			expect( second ).toMatchObject( { target_value: 'choose_path', location_l2: 'choose_path', metadata: { from_step: 'choose_path', to_step: 'hello_theme' } } );
			expect( third.metadata ).toEqual( { from_step: 'pro_features', to_step: null } );
		} );

		test( 'upgrade click uses the step location for choose path and numbered steps', () => {
			const tracker = loadTracker();

			tracker.trackUpgradeClicked( 'choosePath', 'on_topbar' );
			tracker.trackUpgradeClicked( 3, 'on_tooltip' );

			const [ choosePath, step3 ] = sent( 'core_onboarding_upgrade_clicked' ).map( ( e ) => e.payload );

			expect( choosePath ).toMatchObject( { target_value: 'choose_path', location_l1: 'header', location_l2: 'choose_path' } );
			expect( step3 ).toMatchObject( { target_value: '3', location_l1: 'tooltip', location_l2: '3' } );
		} );

		test( 'step 4 view adds show_website_templates, step 1 is unchanged', () => {
			const tracker = loadTracker( { showWebsiteTemplates: false } );

			tracker.trackStepViewed( 4 );
			tracker.trackStepViewed( 1 );

			const [ step4, step1 ] = sent( 'core_onboarding_step_viewed' ).map( ( e ) => e.payload );

			expect( step4.metadata ).toEqual( { show_website_templates: false } );
			expect( step1.metadata ).toBeUndefined();
		} );

		test( 'initiateCoreOnboarding clears stale path keys but keeps the bypass-sent flag', () => {
			const tracker = loadTracker();
			const { ONBOARDING_STORAGE_KEYS } = require( '../../../../../../../../../../app/modules/onboarding/assets/js/utils/modules/storage-manager.js' );

			localStorage.setItem( ONBOARDING_STORAGE_KEYS.CHOOSE_PATH_SELECTED, 'agent_ready' );
			localStorage.setItem( ONBOARDING_STORAGE_KEYS.CHOOSE_PATH_REVISIT, 'true' );
			localStorage.setItem( ONBOARDING_STORAGE_KEYS.STEP_BYPASSED_SENT, 'true' );

			tracker.initiateCoreOnboarding();

			expect( localStorage.getItem( ONBOARDING_STORAGE_KEYS.CHOOSE_PATH_SELECTED ) ).toBeNull();
			expect( localStorage.getItem( ONBOARDING_STORAGE_KEYS.CHOOSE_PATH_REVISIT ) ).toBeNull();
			expect( localStorage.getItem( ONBOARDING_STORAGE_KEYS.STEP_BYPASSED_SENT ) ).toBe( 'true' );
		} );

		test( 'new methods never send step_completed', () => {
			const tracker = loadTracker();

			tracker.trackChoosePathViewed( {} );
			tracker.trackPathSelected( 'continue_setup', 'chooseFeatures' );
			tracker.trackChoosePathHandoff( 'agent_ready' );
			tracker.trackChoosePathBypassed( 'chooseFeatures' );
			tracker.trackBackClicked( 'choosePath', 'hello' );

			expect( sentEvents().map( ( e ) => e.name ).filter( ( name ) => name.includes( 'completed' ) ) ).toEqual( [] );
		} );
	} );
} );
