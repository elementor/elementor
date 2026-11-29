import {
	executeAbility,
	isExpectedAbilityRegistrationError,
} from './wp-abilities-client';
import {
	normalizeAbilityInputSchema,
	injectConfirmationMessageIntoSchema,
	normalizeAbilityOutputSchema,
} from './ability-schema/ability-json-schema';
import { registerAbilityToolDefinition } from './ability-registration/ability-mcp-registry';
import { requireConfirmationMessage } from './validation-utils';
import { createLogger } from './logger';

const logger = createLogger();

function isPlainObject( value ) {
	return typeof value === 'object' && value !== null && ! Array.isArray( value );
}

export function isExpectedToolError( error ) {
	return isExpectedAbilityRegistrationError( error );
}

export function registerAbilityTool( server, ability, toolNameMap ) {
	const toolName = toolNameMap.toToolName( ability.name );
	const adapter = normalizeAbilityInputSchema( ability.inputSchema, ability.name );
	const isDestructive = ability.annotations.destructive === true;
	const inputSchema = isDestructive
		? injectConfirmationMessageIntoSchema( adapter.inputSchema, ability.name )
		: adapter.inputSchema;
	const outputSchema = normalizeAbilityOutputSchema( ability.outputSchema, ability.name );

	registerAbilityToolDefinition( server, {
		name: toolName,
		title: ability.label || ability.name,
		description: ability.description || ability.label || ability.name,
		inputSchema,
		outputSchema,
		annotations: {
			title: ability.label || ability.name,
			readOnlyHint: ability.annotations.readonly === true,
			destructiveHint: isDestructive,
			idempotentHint: ability.annotations.idempotent === true,
		},
		enabled: true,
		handler: async ( args ) => {
			try {
				if ( isDestructive ) {
					const confirmationMessage = typeof args.confirmationMessage === 'string' ? args.confirmationMessage : undefined;
					requireConfirmationMessage( confirmationMessage, `WordPress ability "${ ability.name }"` );
				}

				const input = adapter.extractInput( args ?? {} );
				const result = await executeAbility( {
					name: ability.name,
					input,
					annotations: ability.annotations,
				} );

				return {
					content: [ {
						type: 'text',
						text: JSON.stringify( {
							success: true,
							ability: ability.name,
							annotations: ability.annotations,
							result,
							message: `Executed WordPress ability "${ ability.name }" successfully.`,
						}, null, 2 ),
					} ],
					...( outputSchema !== undefined && isPlainObject( result )
						? { structuredContent: result }
						: {} ),
				};
			} catch ( error ) {
				if ( ! isExpectedToolError( error ) ) {
					logger.error( `wp-abilities tool "${ toolName }" error`, { error, ability: ability.name } );
				}
				throw error;
			}
		},
	} );
}