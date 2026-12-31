import { injectIntoTop } from '@elementor/editor';
import { injectIntoElementsTabActions, injectIntoMyWidgetsTabActions } from '@elementor/editor-elements-panel';

import { LibraryDialog } from './components/library-dialog';
import { OpenLibraryButton } from './components/open-library-button';
import { listenToClassicPanelButton } from './listen-to-classic-panel-button';

const INJECTION_ID = 'widgets-library';

export function init() {
	injectIntoTop( { id: INJECTION_ID, component: LibraryDialog } );
	injectIntoElementsTabActions( { id: INJECTION_ID, component: OpenLibraryButton } );
	injectIntoMyWidgetsTabActions( { id: INJECTION_ID, component: OpenLibraryButton } );
	listenToClassicPanelButton();
}
