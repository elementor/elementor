import {
	ANGIE_SIDEBAR_STATE_OPEN,
	applyWidth,
	clearReferrerRedirect,
	getAngieIframe,
	isAngiePluginActive,
	isAngiePluginAvailable,
	LAYOUT_SIDEBAR,
	loadWidth,
	saveState,
	setReferrerRedirect,
	toggleAngieSidebar,
	waitForAngiePluginActive,
} from '@elementor-external/angie-sdk';

import {
	readSidebarState,
	SIDEBAR_STATE_OPEN,
	writeSidebarState,
} from 'elementor/modules/ai/assets/js/admin/ai-sidebar-state';
import {
	ADMIN_PAGES_ANGIE_APP_ID,
	ensureAdminAngieSdk,
	fetchAdminSessionToken,
	getAdminAngieSdkState,
	getSharedAngieWidgetConfig,
	registerAdminProfileMenuAbility,
	SHARED_ANGIE_INSTANCE_ID,
	SHARED_SDK_STATE_KEY,
} from 'elementor/modules/ai/assets/js/admin/abilities-reader/shared-admin-angie-sdk';
import { enableEndSideResize, injectEndSideStyles } from './end-side-sidebar';
import { getAdminInitialPrompts } from './initial-prompts';

const PROMPT_HASH_KEY = 'angie-prompt';
const PENDING_PROMPT_STORAGE_KEY = 'elementor_agent_ready_pending_angie_prompt';
const ANGIE_ACTIVATION_RETURN_PARAM = 'open-angie';
const ANGIE_READY_TIMEOUT_MS = 10000;
const SIDEBAR_ACTIVE_CLASS = 'angie-sidebar-active';
const PLUGIN_SIDEBAR_CONTAINER_ID = 'angie-sidebar-container';

let adminSessionErrorHandler = null;

export const registerAdminSessionErrorHandler = ( handler ) => {
	adminSessionErrorHandler = handler;
};

const getSdkState = () => getAdminAngieSdkState();

const saveSidebarState = ( isOpen ) => {
	writeSidebarState( isOpen );
};

const wasSidebarLeftOpen = () => SIDEBAR_STATE_OPEN === readSidebarState();

export const canOpenAngie = ( isAiEnabled = false ) => Boolean( isAiEnabled ) || isAngiePluginActive() || Boolean( getAngieIframe() );

const sendPromptToPlugin = ( prompt ) => {
	const iframe = getAngieIframe();

	if ( iframe ) {
		toggleAngieSidebar( iframe, true );
	}

	if ( document.getElementById( PLUGIN_SIDEBAR_CONTAINER_ID ) ) {
		window.toggleAngieSidebar?.( true );
	}

	window.location.hash = `${ PROMPT_HASH_KEY }=${ encodeURIComponent( prompt ) }`;
};

// Mirrored by `getLoadSidebarOptions` / `bootAngieSdk` in packages/packages/angie/editor-angie/src/boot-angie-sdk.ts (editor).
// Keep loadSidebarV2 options (e.g. iframe origin, callbacks, widgetConfig) in sync between both hosts.
const bootSdk = () => {
	const state = getSdkState();

	state.bootPromise ??= ( async () => {
		injectEndSideStyles();

		const sdk = ensureAdminAngieSdk();
		const iframeOrigin = window.elementorAdminAngieToggleConfig?.iframeOrigin;

		await sdk.loadSidebarV2( {
			host: {
				instanceId: SHARED_ANGIE_INSTANCE_ID,
			},
			container: {
				layout: LAYOUT_SIDEBAR,
				styleTheme: 'wordpress',
				create: true,
				persistOpenState: false,
				resizable: false,
			},
			...( iframeOrigin ? { iframe: { origin: iframeOrigin } } : {} ),
			callbacks: {
				getSessionToken: async () => {
					try {
						return await fetchAdminSessionToken();
					} catch ( error ) {
						adminSessionErrorHandler?.( error );
						throw error;
					}
				},
				onClose: releaseReservedSidebarSpace,
				onToggle: saveSidebarState,
			},
			widgetConfig: {
				...getSharedAngieWidgetConfig(),
				suggestions: {
					items: getAdminInitialPrompts(),
				},
			},
		} );

		enableEndSideResize();
		state.isBooted = true;

		await registerAdminProfileMenuAbility( sdk ).catch( () => {} );

		return sdk;
	} )().catch( ( error ) => {
		state.bootPromise = null;
		throw error;
	} );

	return state.bootPromise;
};

const sendPromptToSdk = async ( prompt ) => {
	await openSdkSidebar();

	const sdk = await getSdkState().bootPromise;

	await sdk.waitForReady();
	await sdk.triggerAngie( { prompt, context: { source: ADMIN_PAGES_ANGIE_APP_ID } } );
};

const openSdkSidebar = async ( skipTransition = false ) => {
	await bootSdk();

	window.toggleAngieSidebar?.( true, skipTransition );
};

export const reserveSidebarSpace = () => {
	injectEndSideStyles();
	applyWidth( loadWidth() );
	document.body.classList.add( SIDEBAR_ACTIVE_CLASS );
};

export const releaseReservedSidebarSpace = () => {
	document.body.classList.remove( SIDEBAR_ACTIVE_CLASS );
};

export const resetAngieSdkForTests = () => {
	adminSessionErrorHandler = null;
	delete window[ SHARED_SDK_STATE_KEY ];
};

export const restoreSdkSidebar = () => {
	if ( ! wasSidebarLeftOpen() ) {
		return Promise.resolve();
	}

	reserveSidebarSpace();

	return openSdkSidebar( true );
};

export const retryAdminSession = async () => {
	await fetchAdminSessionToken();
	await openSdkSidebar();
};

export const closeSdkSidebar = () => {
	window.toggleAngieSidebar?.( false );
	saveSidebarState( false );
	releaseReservedSidebarSpace();
};

export const toggleSdkSidebar = () => {
	if ( ! getSdkState().isBooted ) {
		return openSdkSidebar();
	}

	window.toggleAngieSidebar?.();

	return Promise.resolve();
};

export const openAngieWithPrompt = ( prompt ) => {
	if ( getAngieIframe() || isAngiePluginAvailable() ) {
		sendPromptToPlugin( prompt );
		return Promise.resolve();
	}

	return sendPromptToSdk( prompt );
};

export const openAngieAfterInstall = ( prompt, angieAppUrl ) => {
	sessionStorage.setItem( PENDING_PROMPT_STORAGE_KEY, prompt );
	setReferrerRedirect( window.location.href, prompt );
	saveState( ANGIE_SIDEBAR_STATE_OPEN );
	window.location.assign( angieAppUrl );
};

const isReturningFromAngieActivation = () => {
	const hasPromptHash = window.location.hash.includes( `${ PROMPT_HASH_KEY }=` );

	return ! hasPromptHash && new URLSearchParams( window.location.search ).has( ANGIE_ACTIVATION_RETURN_PARAM );
};

// Angie's activation redirect bounces straight back here, so the SDK never reads the stored prompt on the angie-app page.
export const deliverPendingAngiePrompt = async () => {
	const prompt = sessionStorage.getItem( PENDING_PROMPT_STORAGE_KEY );

	if ( ! prompt || ! isReturningFromAngieActivation() ) {
		return;
	}

	try {
		if ( ! await waitForAngiePluginActive( ANGIE_READY_TIMEOUT_MS ) ) {
			return;
		}

		sessionStorage.removeItem( PENDING_PROMPT_STORAGE_KEY );
		clearReferrerRedirect();
		sendPromptToPlugin( prompt );
	} catch {
	}
};
