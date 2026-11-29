import { executeAbility, isExpectedAbilityRegistrationError } from '../wp-abilities-client';
import { normalizeAbilityInputSchema } from '../ability-schema/ability-json-schema';
import { registerAbilityPromptDefinition } from './ability-mcp-registry';
import { createLogger } from '../logger';

const logger = createLogger();

function normalizePromptResult( result ) {
	if (
		result &&
		'object' === typeof result &&
		'messages' in result &&
		Array.isArray( result.messages )
	) {
		return result;
	}

	return {
		messages: [ {
			role: 'user',
			content: {
				type: 'text',
				text: JSON.stringify( result, null, 2 ),
			},
		} ],
	};
}

export function registerAbilityPrompt( server, ability, toolNameMap ) {
	const promptName = toolNameMap.toToolName( ability.name );
	const adapter = normalizeAbilityInputSchema( ability.inputSchema, ability.name );
	const properties = adapter.inputSchema.properties;
	const hasArgs = 'object' === typeof properties && properties !== null && Object.keys( properties ).length > 0;
	const argsSchema = hasArgs ? adapter.inputSchema : undefined;

	registerAbilityPromptDefinition( server, {
		name: promptName,
		title: ability.label || ability.name,
		description: ability.description || ability.label || ability.name,
		argsSchema,
		enabled: true,
		handler: async ( args ) => {
			try {
				const input = adapter.extractInput( args ?? {} );
				const result = await executeAbility( {
					name: ability.name,
					input,
					annotations: ability.annotations,
				} );
				return normalizePromptResult( result );
			} catch ( error ) {
				if ( ! isExpectedAbilityRegistrationError( error ) ) {
					logger.error( `wp-abilities prompt "${ promptName }" error`, { error, ability: ability.name } );
				}
				throw error;
			}
		},
	} );
}
