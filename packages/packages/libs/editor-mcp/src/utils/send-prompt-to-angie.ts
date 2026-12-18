import { getAngieIframe, toggleAngieSidebar } from '@elementor/editor-angie-sdk';

import { type AngiePrompt } from '../types/open-angie-request';
import { formatAngiePromptAsText, toAngiePrompt } from './format-angie-prompt';
import { openLoadedEditorAngie } from './open-loaded-editor-angie';

export const sendPromptToAngie = ( input?: string | AngiePrompt ) => {
	if ( openLoadedEditorAngie( input ) ) {
		return;
	}

	const angieSidebar = getAngieIframe();

	if ( ! angieSidebar ) {
		return;
	}

	toggleAngieSidebar( angieSidebar, true );

	const prompt = formatAngiePromptAsText( toAngiePrompt( input ) );

	if ( ! prompt ) {
		return;
	}

	window.location.hash = `angie-prompt=${ encodeURIComponent( prompt ) }`;
};
