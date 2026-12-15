import { injectIntoLogic, injectIntoTop } from '@elementor/editor';
import { registerPanel } from '@elementor/editor-panels';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { blockCommand } from '@elementor/editor-v1-adapters';

import { AtomicEntryRedirect } from './components/atomic-entry-redirect';
import { FinderEntry } from './components/finder-entry';
import { LegacyPanelSwitcher } from './components/legacy-panel-switcher';
import { registerLegacyHiding } from './legacy-hiding/register-legacy-hiding';
import { isPanelOpen, panel } from './panel';

export function init() {
	if ( ! isEditorExperienceEnabled() ) {
		return;
	}

	registerPanel( panel );
	registerLegacyHiding();

	blockCommand( { command: 'panel/open-default', condition: ( { refresh } ) => ! refresh && isPanelOpen() } );

	injectIntoLogic( { id: 'atomic-elements-panel-entry-redirect', component: AtomicEntryRedirect } );
	injectIntoLogic( { id: 'atomic-elements-panel-finder-entry', component: FinderEntry } );
	injectIntoTop( { id: 'atomic-elements-panel-legacy-switcher', component: LegacyPanelSwitcher } );
}
