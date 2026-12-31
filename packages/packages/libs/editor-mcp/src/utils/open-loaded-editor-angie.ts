import { type AngiePrompt } from '../types/open-angie-request';
import { formatAgentContext, formatAngiePromptAsText, toAngiePrompt } from './format-angie-prompt';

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
				// An attachment, not `context`: Angie keeps `context` for every later message, also after a
				// new chat, so a stale element ID would reach requests that are not about that element.
				sdk: {
					contextAttachment: {
						label: `Editor: ${ agentContext.entryPoint }`,
						content: formatAgentContext( agentContext ),
					},
				},
				plugin: { prompt: formatAngiePromptAsText( angiePrompt ) },
		  }
		: { prompt };

	Promise.resolve( openAngie( request ) ).catch( ( error ) => {
		// eslint-disable-next-line no-console
		console.error( 'Failed to open Angie:', error );
	} );

	return true;
};
