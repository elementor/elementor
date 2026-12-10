import { register } from '@elementor/editor-elements-panel-notice';
import { __privateListenTo as listenTo, v1ReadyEvent } from '@elementor/editor-v1-adapters';

import { ProSetupNotice } from './components/pro-setup-notice';
import { showConnectSuccessNotificationAfterReloadIfPending } from './utils/post-reload-connect-success-notification';
import { PRO_SETUP_CONNECT_RELOAD_QUERY_PARAM } from './utils/pro-setup-query-params';

function stripConnectReloadQueryParam() {
	try {
		const url = new URL( window.location.href );

		if ( ! url.searchParams.has( PRO_SETUP_CONNECT_RELOAD_QUERY_PARAM ) ) {
			return;
		}

		url.searchParams.delete( PRO_SETUP_CONNECT_RELOAD_QUERY_PARAM );
		window.history.replaceState( null, '', url.toString() );
	} catch {
		// ignore
	}
}

export function init() {
	register( ProSetupNotice, 'pro-setup-promotion-notice' );

	listenTo( v1ReadyEvent(), () => {
		stripConnectReloadQueryParam();
		showConnectSuccessNotificationAfterReloadIfPending();
	} );
}
