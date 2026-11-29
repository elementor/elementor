import { registerAbilityTool } from '../ability-tool-registration';
import { buildToolNameMap } from '../tool-name-map';
import { installAbilityMcpHandlers } from './ability-mcp-registry';
import { registerAbilityPrompt } from './ability-prompt-registration';
import { registerAbilityResource } from './ability-resource-registration';
import { createLogger } from '../logger';

const logger = createLogger();

export function registerAbilitiesOnServer( server, abilities ) {
	const namedAbilities = abilities.filter( ( ability ) => ability.mcpType === 'tool' || ability.mcpType === 'prompt' );
	let toolNameMap;
	try {
		toolNameMap = buildToolNameMap( namedAbilities.map( ( ability ) => ability.name ) );
	} catch ( error ) {
		logger.error( 'WP abilities catalog has name collisions; ability tools and prompts will not be registered', {
			error: error instanceof Error ? error.message : String( error ),
		} );
	}

	for ( const ability of abilities ) {
		try {
			switch ( ability.mcpType ) {
				case 'resource':
					registerAbilityResource( server, ability );
					break;
				case 'prompt':
					if ( ! toolNameMap ) {
						break;
					}
					registerAbilityPrompt( server, ability, toolNameMap );
					break;
				default:
					if ( ! toolNameMap ) {
						break;
					}
					registerAbilityTool( server, ability, toolNameMap );
			}
		} catch ( error ) {
			logger.warn( 'Failed to register WP ability on MCP server; skipping', {
				abilityName: ability.name,
				mcpType: ability.mcpType,
				error: error instanceof Error ? error.message : String( error ),
			} );
		}
	}

	installAbilityMcpHandlers( server );
}