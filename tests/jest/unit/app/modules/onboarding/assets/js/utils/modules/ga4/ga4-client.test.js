const SOURCE = 'elementor/app/modules/onboarding/assets/js/utils/modules/ga4/ga4-client';

function setEditorEventsConfig( overrides = {} ) {
	global.elementorCommon = {
		config: {
			editor_events: {
				can_send_events: true,
				ga4_enabled: true,
				ga4_proxy_host: 'https://example.test/wp-json/elementor/v1/events/ga4',
				...overrides,
			},
		},
	};
}

describe( 'Onboarding GA4 client', () => {
	let fetchMock;

	beforeEach( () => {
		jest.resetModules();

		localStorage.clear();
		sessionStorage.clear();

		// Force the fetch keepalive path so the request body is a readable string.
		delete global.navigator.sendBeacon;

		fetchMock = jest.fn( () => Promise.resolve() );
		global.fetch = fetchMock;

		setEditorEventsConfig();
	} );

	afterEach( () => {
		delete global.elementorCommon;
		delete global.fetch;
	} );

	function lastRequestBody() {
		expect( fetchMock ).toHaveBeenCalledTimes( 1 );
		return JSON.parse( fetchMock.mock.calls[ 0 ][ 1 ].body );
	}

	it( 'does not send when GA4 is not enabled', () => {
		setEditorEventsConfig( { ga4_enabled: false } );
		const { sendEvent } = require( SOURCE );

		const result = sendEvent( 'page_view', { step: 1 } );

		expect( result ).toBe( false );
		expect( fetchMock ).not.toHaveBeenCalled();
	} );

	it( 'still sends when Mixpanel is disabled but GA4 is enabled', () => {
		setEditorEventsConfig( { can_send_events: false, ga4_enabled: true } );
		const { sendEvent } = require( SOURCE );

		expect( sendEvent( 'page_view', { step: 1 } ) ).toBe( true );
		expect( fetchMock ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'posts a single event with session_id, engagement_time and funnel injected', () => {
		const { sendEvent } = require( SOURCE );

		const result = sendEvent( 'page_view', { section: 'elementor account', step: 1 } );

		expect( result ).toBe( true );

		const body = lastRequestBody();
		expect( body.client_id ).toEqual( expect.any( String ) );
		expect( body.events ).toHaveLength( 1 );
		expect( body.events[ 0 ].name ).toBe( 'page_view' );
		expect( body.events[ 0 ].params.section ).toBe( 'elementor account' );
		expect( body.events[ 0 ].params.step ).toBe( 1 );
		expect( body.events[ 0 ].params.funnel ).toBe( 'onboarding wizard' );
		expect( body.events[ 0 ].params.session_id ).toEqual( expect.any( String ) );
		expect( body.events[ 0 ].params.engagement_time_msec ).toBe( 1 );
	} );

	it( 'reuses a stored client_id even after a Mixpanel device id becomes available', () => {
		localStorage.setItem( 'elementor_onboarding_ga4_client_id', 'stored-id' );
		global.elementorCommon.config.editor_events.mixpanelInstance = {
			get_property: () => 'mixpanel-device-id',
		};
		const { getClientId } = require( SOURCE );

		expect( getClientId() ).toBe( 'stored-id' );
		expect( getClientId() ).toBe( 'stored-id' );
	} );

	it( 'seeds the client_id from the Mixpanel $device_id when none is stored', () => {
		global.elementorCommon.config.editor_events.mixpanelInstance = {
			get_property: ( key ) => ( '$device_id' === key ? 'mixpanel-device-id' : null ),
		};
		const { getClientId } = require( SOURCE );

		expect( getClientId() ).toBe( 'mixpanel-device-id' );
		expect( localStorage.getItem( 'elementor_onboarding_ga4_client_id' ) ).toBe( 'mixpanel-device-id' );
	} );

	it( 'falls back to a generated client_id and persists it when no device id exists', () => {
		const { getClientId } = require( SOURCE );

		const first = getClientId();

		expect( first ).toEqual( expect.any( String ) );
		expect( first.length ).toBeGreaterThan( 0 );
		expect( localStorage.getItem( 'elementor_onboarding_ga4_client_id' ) ).toBe( first );
		expect( getClientId() ).toBe( first );
	} );

	it( 'keeps one session_id for the whole session', () => {
		const { getSessionId } = require( SOURCE );

		const first = getSessionId();

		expect( first ).toMatch( /^\d+$/ );
		expect( getSessionId() ).toBe( first );
		expect( sessionStorage.getItem( 'elementor_onboarding_ga4_session_id' ) ).toBe( first );
	} );

	it( 'reports engagement time as 1 on the first event and a positive delta after', () => {
		const { nextEngagementTimeMsec, resetEngagementTimer } = require( SOURCE );

		resetEngagementTimer();

		expect( nextEngagementTimeMsec() ).toBe( 1 );
		expect( nextEngagementTimeMsec() ).toBeGreaterThanOrEqual( 1 );
	} );
} );
