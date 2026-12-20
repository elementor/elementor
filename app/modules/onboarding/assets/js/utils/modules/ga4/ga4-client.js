/**
 * Low-level GA4 transport for onboarding events.
 *
 * Events are posted to the plugin's own REST route, which attaches the api_secret, the connect
 * user id and the user IP server-side and forwards them to GA4 via the Measurement Protocol.
 *
 * Unlike the Mixpanel path, this does NOT wait for Mixpanel to initialise: GA4 has its own
 * identifiers and must keep working even if Mixpanel never loads.
 */

export const CLIENT_ID_KEY = 'elementor_onboarding_ga4_client_id';
export const SESSION_ID_KEY = 'elementor_onboarding_ga4_session_id';

let lastEventTime = 0;

function getEditorEventsConfig() {
	return elementorCommon?.config?.editor_events || null;
}

export function isGa4Enabled() {
	const config = getEditorEventsConfig();

	return !! ( config?.can_send_events && config?.ga4_enabled && config?.ga4_proxy_host );
}

function safeGetItem( storage, key ) {
	try {
		return storage.getItem( key );
	} catch ( error ) {
		return null;
	}
}

function safeSetItem( storage, key, value ) {
	try {
		storage.setItem( key, value );
	} catch ( error ) {
		// Storage unavailable (private mode, quota) - identifiers fall back to in-memory values.
	}
}

function generateUuid() {
	if ( 'function' === typeof crypto?.randomUUID ) {
		return crypto.randomUUID();
	}

	const bytes = new Uint8Array( 16 );
	crypto.getRandomValues( bytes );

	bytes[ 6 ] = ( bytes[ 6 ] % 16 ) + 0x40;
	bytes[ 8 ] = ( bytes[ 8 ] % 64 ) + 0x80;

	const hex = Array.from( bytes, ( byte ) => byte.toString( 16 ).padStart( 2, '0' ) ).join( '' );

	return `${ hex.slice( 0, 8 ) }-${ hex.slice( 8, 12 ) }-${ hex.slice( 12, 16 ) }-${ hex.slice( 16, 20 ) }-${ hex.slice( 20 ) }`;
}

function readMixpanelDeviceId() {
	try {
		const instance = getEditorEventsConfig()?.mixpanelInstance ||
			elementorCommon?.eventsManager?.getMixpanelInstance?.();

		const deviceId = instance?.get_property?.( '$device_id' );

		return deviceId || null;
	} catch ( error ) {
		return null;
	}
}

/**
 * A stable GA client_id. First call seeds it from the Mixpanel $device_id (or a fresh UUID) and
 * persists it; every later call reuses the stored value even if Mixpanel becomes available later,
 * because a stable id matters more than matching Mixpanel.
 */
export function getClientId() {
	const stored = safeGetItem( localStorage, CLIENT_ID_KEY );

	if ( stored ) {
		return stored;
	}

	const clientId = readMixpanelDeviceId() || generateUuid();

	safeSetItem( localStorage, CLIENT_ID_KEY, clientId );

	return clientId;
}

/**
 * One numeric session id (Unix seconds) for the whole onboarding, held in sessionStorage.
 */
export function getSessionId() {
	const stored = safeGetItem( sessionStorage, SESSION_ID_KEY );

	if ( stored ) {
		return stored;
	}

	const sessionId = String( Math.floor( Date.now() / 1000 ) );

	safeSetItem( sessionStorage, SESSION_ID_KEY, sessionId );

	return sessionId;
}

/**
 * Milliseconds of engagement since the previous event in this page session. First event is 1;
 * every value is a positive integer, as GA4 requires.
 */
export function nextEngagementTimeMsec() {
	const now = Date.now();
	const delta = lastEventTime ? Math.max( 1, now - lastEventTime ) : 1;

	lastEventTime = now;

	return delta;
}

export function resetEngagementTimer() {
	lastEventTime = 0;
}

function post( proxyHost, body ) {
	try {
		if ( 'function' === typeof navigator?.sendBeacon ) {
			const blob = new Blob( [ body ], { type: 'application/json' } );

			if ( navigator.sendBeacon( proxyHost, blob ) ) {
				return true;
			}
		}

		if ( 'function' === typeof fetch ) {
			fetch( proxyHost, {
				method: 'POST',
				body,
				keepalive: true,
				credentials: 'same-origin',
				headers: { 'Content-Type': 'application/json' },
			} ).catch( () => {} );

			return true;
		}
	} catch ( error ) {
		// Swallow - analytics must never break onboarding.
	}

	return false;
}

/*
 * Send a single GA4 event. session_id, engagement_time_msec and funnel are added here so call
 * sites only pass the event-specific params.
 */
export function sendEvent( name, params = {} ) {
	if ( ! isGa4Enabled() ) {
		return false;
	}

	const proxyHost = getEditorEventsConfig().ga4_proxy_host;

	const body = JSON.stringify( {
		client_id: getClientId(),
		events: [
			{
				name,
				params: {
					session_id: getSessionId(),
					engagement_time_msec: nextEngagementTimeMsec(),
					funnel: 'onboarding wizard',
					...params,
				},
			},
		],
	} );

	return post( proxyHost, body );
}
