import { injectIntoLogic, injectIntoTop } from '@elementor/editor';
import { isAtomicElementsPanelEnabled } from '@elementor/editor-elements-panel';
import { registerPanel } from '@elementor/editor-panels';
import { blockCommand } from '@elementor/editor-v1-adapters';

import { AtomicEntryRedirect } from './components/atomic-entry-redirect';
import { LegacyPanelSwitcher } from './components/legacy-panel-switcher';
import { registerLegacyHiding } from './legacy-hiding/register-legacy-hiding';
import { isPanelOpen, panel } from './panel';

export function init() {
	if ( ! isAtomicElementsPanelEnabled() ) {
		return;
	}

	registerPanel( panel );
	registerLegacyHiding();

	blockCommand( { command: 'panel/open-default', condition: ( { refresh } ) => ! refresh && isPanelOpen() } );

	injectIntoLogic( { id: 'atomic-elements-panel-entry-redirect', component: AtomicEntryRedirect } );
	injectIntoTop( { id: 'atomic-elements-panel-legacy-switcher', component: LegacyPanelSwitcher } );
}
