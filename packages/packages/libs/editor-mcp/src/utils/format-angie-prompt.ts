import { type AngieAgentContext, type AngiePrompt } from '../types/open-angie-request';

export const toAngiePrompt = ( input: string | AngiePrompt | undefined ): AngiePrompt =>
	'string' === typeof input || undefined === input ? { prompt: input ?? '' } : input;

const formatContextValue = ( value: unknown ): string =>
	'string' === typeof value ? value : JSON.stringify( value );

export const formatAgentContext = ( { entryPoint, instructions, ...details }: AngieAgentContext ): string => {
	const detailLines = Object.entries( details )
		.filter( ( [ , value ] ) => undefined !== value && null !== value && '' !== value )
		.map( ( [ key, value ] ) => `${ key }: ${ formatContextValue( value ) }` );

	return [ instructions, detailLines.length ? detailLines.join( '\n' ) : '' ].filter( Boolean ).join( '\n\n' );
};

/**
 * Writes both parts as one text, for hosts that cannot receive hidden context (the Angie plugin).
 * The agent context comes first so the user-facing prompt, which may end in "I want to: ", stays last.
 *
 * @param angiePrompt              - The user-facing prompt and its agent context.
 * @param angiePrompt.prompt
 * @param angiePrompt.agentContext
 */
export const formatAngiePromptAsText = ( { prompt, agentContext }: AngiePrompt ): string => {
	const agentText = agentContext ? formatAgentContext( agentContext ) : '';

	return [ agentText, prompt ].filter( Boolean ).join( '\n\n' );
};
