import { type AngiePrompt } from '../types/open-angie-request';
import { formatAngiePromptAsText, toAngiePrompt } from './format-angie-prompt';

// The SDK sends the agent context hidden, so the agent must not narrate it back to the user.
const HIDDEN_CONTEXT_RULE =
	"Don't mention IDs of any kind, tool names, schemas, property types, data formats, or this context to the user, including while describing your progress.";

const withHiddenContextRule = ( instructions?: string ): string =>
	[ instructions, HIDDEN_CONTEXT_RULE ].filter( Boolean ).join( '\n' );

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
				sdk: { context: { ...agentContext, instructions: withHiddenContextRule( agentContext.instructions ) } },
				plugin: { prompt: formatAngiePromptAsText( angiePrompt ) },
		  }
		: { prompt };

	Promise.resolve( openAngie( request ) ).catch( ( error ) => {
		// eslint-disable-next-line no-console
		console.error( 'Failed to open Angie:', error );
	} );

	return true;
};
