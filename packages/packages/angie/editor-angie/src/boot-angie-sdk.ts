import {
	type AngieMcpSdk,
	EDITOR_ANGIE_APP_ID,
	getAngieIframe,
	getAngieSdk,
	LAYOUT_SIDEBAR,
	type LoadSidebarV2Options,
	registerProfileMenuAbility,
	SHARED_ANGIE_INSTANCE_ID,
	toggleAngieSidebar,
} from '@elementor/editor-angie-sdk';

import { attachEditorMcpServers } from './attach-editor-mcp-servers';
import { ensureHelpCenterAbility } from './help-center-ability';
import { getEditorInitialPrompts } from './initial-prompts';
import { fetchSessionToken } from './session-token';
import { getSharedAngieWidgetConfig } from './shared-widget-config';

export { getSharedAngieWidgetConfig } from './shared-widget-config';
export type { AngieSharedWidgetConfig } from './shared-widget-config';

export { EDITOR_ANGIE_APP_ID };
export const EDITOR_ANGIE_CONTAINER_ID = 'elementor-editor-angie';
const CONTAINER_POLL_ATTEMPTS = 10;
const CONTAINER_POLL_INTERVAL_MS = 10;

let closeHandler: ( () => void ) | null = null;
let sessionErrorHandler: ( ( error: unknown ) => void ) | null = null;
let sdk: AngieMcpSdk | null = null;
let bootPromise: Promise< AngieMcpSdk > | null = null;

export const registerAngieCloseHandler = ( handler: () => void ) => {
	closeHandler = handler;
};

export const registerAngieSessionErrorHandler = ( handler: ( ( error: unknown ) => void ) | null ) => {
	sessionErrorHandler = handler;
};

const waitForAngieContainer = async () => {
	for ( let attempt = 0; attempt < CONTAINER_POLL_ATTEMPTS; attempt++ ) {
		const container = document.getElementById( EDITOR_ANGIE_CONTAINER_ID );

		if ( container ) {
			container.style.display = 'flex';
			container.style.flexDirection = 'column';
			container.style.height = '100%';
			container.style.width = '100%';

			return;
		}

		await new Promise( ( resolve ) => {
			setTimeout( resolve, CONTAINER_POLL_INTERVAL_MS );
		} );
	}

	throw new Error(
		`Angie container #${ EDITOR_ANGIE_CONTAINER_ID } not found after ${ CONTAINER_POLL_ATTEMPTS } attempts`
	);
};

// Mirrored by `bootSdk` in modules/agents/assets/js/admin/scanner/open-angie.js (admin pages).
// Keep loadSidebarV2 options (e.g. iframe origin, callbacks, widgetConfig) in sync between both hosts.
export const getLoadSidebarOptions = (): LoadSidebarV2Options => {
	const iframeOrigin = window.elementorEditorAngie?.iframeOrigin;

	return {
		host: {
			appId: EDITOR_ANGIE_APP_ID,
			instanceId: SHARED_ANGIE_INSTANCE_ID,
		},
		container: {
			id: EDITOR_ANGIE_CONTAINER_ID,
			layout: LAYOUT_SIDEBAR,
			skipDefaultCss: true,
			persistOpenState: false,
			chatToggleButton: {
				enabled: false,
				selector: '',
			},
		},
		...( iframeOrigin ? { iframe: { origin: iframeOrigin } } : {} ),
		widgetConfig: {
			...getSharedAngieWidgetConfig(),
			suggestions: {
				items: getEditorInitialPrompts(),
			},
		},
		callbacks: {
			getSessionToken: async () => {
				try {
					return ( await fetchSessionToken() ) ?? '';
				} catch ( error ) {
					sessionErrorHandler?.( error );
					throw error;
				}
			},
			onClose: () => closeHandler?.(),
		},
	};
};

export const openAngieIframe = () => {
	const iframe = getAngieIframe();

	if ( ! iframe ) {
		return;
	}

	toggleAngieSidebar( iframe, true );
};

export const resetAngieSdkForTests = () => {
	closeHandler = null;
	sessionErrorHandler = null;
	sdk = null;
	bootPromise = null;
};

export const bootAngieSdk = (): Promise< AngieMcpSdk > => {
	if ( sdk ) {
		return Promise.resolve( sdk );
	}

	if ( bootPromise ) {
		return bootPromise;
	}

	bootPromise = ( async () => {
		try {
			await waitForAngieContainer();

			const instance = getAngieSdk();

			await instance.loadSidebarV2( getLoadSidebarOptions() );
			openAngieIframe();

			sdk = instance;

			// Awaited so `openAngie()` cannot send the first prompt before the editor tools are registered.
			// The catch keeps the boot alive when registration fails, like the help-center ability below.
			await attachEditorMcpServers( instance ).catch( ( error ) => {
				// eslint-disable-next-line no-console
				console.error( 'Angie editor MCP servers registration failed:', error );
			} );

			await ensureHelpCenterAbility( instance ).catch( ( error ) => {
				// eslint-disable-next-line no-console
				console.error( 'Angie help-center ability registration failed:', error );
			} );

			await registerProfileMenuAbility( instance, { refreshSessionInfo: fetchSessionToken } ).catch(
				( error ) => {
					// eslint-disable-next-line no-console
					console.error( 'Angie profile menu registration failed:', error );
				}
			);

			return instance;
		} catch ( error ) {
			bootPromise = null;
			sdk = null;
			throw error;
		}
	} )();

	return bootPromise;
};
