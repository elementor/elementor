import { getAngieIframe, toggleAngieSidebar } from '@elementor/editor-angie-sdk';

import { openLoadedEditorAngie } from './open-loaded-editor-angie';

export const sendPromptToAngie = ( prompt?: string ) => {
	if ( openLoadedEditorAngie( prompt ) ) {
		return;
	}

	const angieSidebar = getAngieIframe();

	if ( ! angieSidebar ) {
		return;
	}

	toggleAngieSidebar( angieSidebar, true );

	if ( ! prompt ) {
		return;
	}

	window.location.hash = `angie-prompt=${ encodeURIComponent( prompt ) }`;
};
