import {
	type AngieMcpSdk,
	EDITOR_ANGIE_APP_ID,
	getAngieIframe,
	getAngieSdk,
	LAYOUT_SIDEBAR,
	type LoadSidebarV2Options,
	toggleAngieSidebar,
} from '@elementor/editor-angie-sdk';

import { attachEditorMcpServers } from './attach-editor-mcp-servers';
import { ensureHelpCenterAbility } from './help-center-ability';

export { EDITOR_ANGIE_APP_ID };
export const EDITOR_ANGIE_CONTAINER_ID = 'elementor-editor-angie';
const CONTAINER_POLL_ATTEMPTS = 10;
const CONTAINER_POLL_INTERVAL_MS = 10;

let sdk: AngieMcpSdk | null = null;
let bootPromise: Promise< AngieMcpSdk > | null = null;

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

let shouldAutoSignInOnBoot = false;

export const requestAutoSignInOnBoot = () => {
	shouldAutoSignInOnBoot = true;
};

type WidgetConfig = NonNullable< LoadSidebarV2Options[ 'widgetConfig' ] >;
type SignInScreenConfig = NonNullable< WidgetConfig[ 'signInScreen' ] > & { autoSignIn?: boolean };

const getSignInScreenConfig = (): Pick< WidgetConfig, 'signInScreen' > => {
	if ( ! shouldAutoSignInOnBoot ) {
		return {};
	}

	const signInScreen: SignInScreenConfig = { autoSignIn: true };

	return { signInScreen };
};

export const getLoadSidebarOptions = (): LoadSidebarV2Options => ( {
	host: {
		appId: EDITOR_ANGIE_APP_ID,
		instanceId: EDITOR_ANGIE_APP_ID,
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
	widgetConfig: {
		localServers: {
			skipLoading: true,
		},
		...getSignInScreenConfig(),
	},
} );

export const openAngieIframe = () => {
	const iframe = getAngieIframe();

	if ( ! iframe ) {
		return;
	}

	toggleAngieSidebar( iframe, true );
};

export const resetAngieSdkForTests = () => {
	sdk = null;
	bootPromise = null;
	shouldAutoSignInOnBoot = false;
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
			shouldAutoSignInOnBoot = false;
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

			return instance;
		} catch ( error ) {
			bootPromise = null;
			sdk = null;
			throw error;
		}
	} )();

	return bootPromise;
};
