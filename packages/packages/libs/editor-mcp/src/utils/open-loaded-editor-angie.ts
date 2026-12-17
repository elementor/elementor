import { type AngiePrompt } from '../types/open-angie-request';
import { formatAngiePromptAsText, toAngiePrompt } from './format-angie-prompt';

const getLoadedEditorAngie = () => {
	return window.elementorV2?.editorAngie?.openAngie;
};

export const hasLoadedEditorAngie = (): boolean => Boolean( getLoadedEditorAngie() );

export const openLoadedEditorAngie = ( input: string | AngiePrompt | undefined ): boolean => {
	const openAngie = getLoadedEditorAngie();

	if ( ! openAngie ) {
		return false;
	}

	const angiePrompt = toAngiePrompt( input );
	const { prompt, agentContext } = angiePrompt;
	const request = agentContext
		? {
				prompt,
				sdk: { context: { ...agentContext } },
				plugin: { prompt: formatAngiePromptAsText( angiePrompt ) },
		  }
		: { prompt };

	Promise.resolve( openAngie( request ) ).catch( ( error ) => {
		// eslint-disable-next-line no-console
		console.error( 'Failed to open Angie:', error );
	} );

	return true;
};
