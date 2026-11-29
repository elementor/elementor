import { registerAbilityTool } from '../ability-tool-registration';
import { buildToolNameMap } from '../tool-name-map';
import { installAbilityMcpHandlers } from './ability-mcp-registry';
import { registerAbilityPrompt } from './ability-prompt-registration';
import { registerAbilityResource } from './ability-resource-registration';
import { createLogger } from '../logger';

const logger = createLogger();

export function registerAbilitiesOnServer( server, abilities ) {
	const namedAbilities = abilities.filter( ( ability ) => 'tool' === ability.mcpType || 'prompt' === ability.mcpType );
	const toolNameMap = buildToolNameMap( namedAbilities.map( ( ability ) => ability.name ) );

	if ( toolNameMap.skipped.length > 0 ) {
		logger.warn( 'Skipped WP abilities with invalid or colliding tool names; registering the rest', {
			skipped: toolNameMap.skipped,
		} );
	}

	for ( const ability of abilities ) {
		try {
			switch ( ability.mcpType ) {
				case 'resource':
					registerAbilityResource( server, ability );
					break;
				case 'prompt':
					if ( ! toolNameMap.hasAbility( ability.name ) ) {
						break;
					}
					registerAbilityPrompt( server, ability, toolNameMap );
					break;
				default:
					if ( ! toolNameMap.hasAbility( ability.name ) ) {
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
