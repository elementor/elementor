import {
	clearEventQueue,
	enqueueEvent,
	getEventQueue,
	STORAGE_KEY,
} from './event-queue.js';
import { getFlowVariant } from '../flow-config.js';
import { getString, ONBOARDING_STORAGE_KEYS, setString } from './storage-manager.js';
import {
	createCoreOnboardingPayload,
	createEditorPayload,
	ONBOARDING_EVENTS,
} from './onboarding-event-names.js';

export const ONBOARDING_EVENTS_MAP = {
	...ONBOARDING_EVENTS,
	SESSION_REPLAY_START: ONBOARDING_EVENTS.SESSION_REPLAY_START,
};

export const ONBOARDING_STEP_NAMES = {
	CONNECT: 'connect',
	HELLO_BIZ: 'hello_theme',
	PRO_FEATURES: 'pro_features',
	SITE_STARTER: 'site_starter',
	SITE_NAME: 'site_name',
	SITE_LOGO: 'site_logo',
	ONBOARDING_START: 'onboarding_start',
};

export function canSendEvents() {
	return elementorCommon?.config?.editor_events?.can_send_events || false;
}

export function isEventsManagerAvailable() {
	return elementorCommon?.eventsManager &&
		'function' === typeof elementorCommon.eventsManager.dispatchEvent;
}

function isMixpanelInitialized() {
	const configuredInstance = elementorCommon?.config?.editor_events?.mixpanelInstance;
	if ( configuredInstance?.isInitialized ) {
		return true;
	}

	if ( elementorCommon?.eventsManager?.isMixpanelReady?.() ) {
		return true;
	}

	return false;
}

function isAnalyticsReady() {
	return isEventsManagerAvailable() &&
		canSendEvents() &&
		isMixpanelInitialized() &&
		elementorCommon.eventsManager.isMixpanelReady?.();
}

export function initializeAndEnableTracking( onReady ) {
	if ( ! isEventsManagerAvailable() ) {
		return;
	}

	const finishInitialization = () => {
		if ( ! elementorCommon.eventsManager.trackingEnabled ) {
			elementorCommon.eventsManager.enableTracking();
		}

		if ( onReady ) {
			onReady();
		}
	};

	if ( isMixpanelInitialized() ) {
		finishInitialization();
		return;
	}

	try {
		elementorCommon.eventsManager.initializeMixpanel( () => {
			finishInitialization();
		} );
	} catch ( error ) {
		if ( onReady ) {
			onReady();
		}
	}
}

function flushQueueInternal() {
	const queued = [ ...getEventQueue() ].sort( ( a, b ) => a.timestamp - b.timestamp );
	const stillPending = [];

	queued.forEach( ( event ) => {
		if ( ! event?.name || ! event?.payload ) {
			return;
		}

		const dispatched = dispatch( event.name, event.payload );
		if ( true !== dispatched ) {
			stillPending.push( event );
		}
	} );

	if ( 0 === stillPending.length ) {
		clearEventQueue();
		return;
	}

	try {
		sessionStorage.setItem( STORAGE_KEY, JSON.stringify( stillPending ) );
	} catch ( error ) {
		// Storage unavailable.
	}
}

export function resolveFlowVariant() {
	try {
		if ( globalThis.elementorAppConfig?.onboarding ) {
			const variant = getFlowVariant();

			if ( variant !== getString( ONBOARDING_STORAGE_KEYS.FLOW_VARIANT ) ) {
				setString( ONBOARDING_STORAGE_KEYS.FLOW_VARIANT, variant );
			}

			return variant;
		}

		return getString( ONBOARDING_STORAGE_KEYS.FLOW_VARIANT ) || getFlowVariant();
	} catch ( error ) {
		return getFlowVariant();
	}
}

export function dispatch( eventName, payload = {}, options = {} ) {
	if ( ! isEventsManagerAvailable() ) {
		return false;
	}

	if ( ! canSendEvents() ) {
		return false;
	}

	if ( ! isAnalyticsReady() ) {
		return false;
	}

	try {
		elementorCommon.eventsManager.dispatchEvent( eventName, payload, options );
		return true;
	} catch ( error ) {
		return false;
	}
}

export function trackEvent( eventName, payload, dedupeKey = null, options = {} ) {
	const basePayload = payload.window_name ? payload : createCoreOnboardingPayload( payload );
	const fullPayload = {
		...basePayload,
		flow_variant: basePayload.flow_variant ?? resolveFlowVariant(),
	};

	if ( ! canSendEvents() ) {
		enqueueEvent( eventName, fullPayload, dedupeKey );
		return false;
	}

	if ( ! isAnalyticsReady() ) {
		enqueueEvent( eventName, fullPayload, dedupeKey );
		initializeAndEnableTracking( () => {
			flushQueueInternal();
		} );
		return false;
	}

	let dispatchResult = false;

	initializeAndEnableTracking( () => {
		dispatchResult = dispatch( eventName, fullPayload, options );
	} );

	return dispatchResult;
}

export function flushQueue( afterFlush ) {
	if ( ! canSendEvents() || ! isEventsManagerAvailable() ) {
		return;
	}

	initializeAndEnableTracking( () => {
		flushQueueInternal();
		if ( afterFlush ) {
			afterFlush();
		}
	} );
}

export function dispatchIfAllowed( eventName, payload = {} ) {
	if ( canSendEvents() ) {
		return dispatch( eventName, payload );
	}
	return false;
}

export function dispatchEditorEvent( eventName, additionalData = {} ) {
	const payload = createEditorPayload( additionalData );
	return trackEvent( eventName, payload );
}

export function dispatchPostClickEvent( clickOrder, clickData ) {
	const formattedAction = formatClickAction( clickData.title, clickData.selector );

	return trackEvent( ONBOARDING_EVENTS.POST_CLICK, createEditorPayload( {
		interaction_type: 'click',
		target_type: 'element',
		target_name: 'post_onboarding_click',
		interaction_result: 'click_recorded',
		target_value: String( clickOrder ),
		target_location: 'editor',
		location_l1: 'editor',
		metadata: {
			click_action: formattedAction,
		},
	} ) );
}

export function formatClickAction( title, selector ) {
	if ( ! title && ! selector ) {
		return '';
	}

	if ( ! title ) {
		return selector;
	}

	if ( ! selector ) {
		return title;
	}

	return `${ title } / ${ selector }`;
}

const EventDispatcher = {
	canSendEvents,
	isEventsManagerAvailable,
	initializeAndEnableTracking,
	dispatch,
	trackEvent,
	flushQueue,
	dispatchIfAllowed,
	dispatchEditorEvent,
	dispatchPostClickEvent,
	formatClickAction,
	ONBOARDING_EVENTS,
};

export default EventDispatcher;
