import { registerProfileMenuAbility } from '@elementor/editor-angie-sdk';
import { ensureAdminAngieSdk, fetchAdminSessionToken } from './shared-admin-angie-sdk';
import { loadAbilitiesReader } from './abilities-reader-bootstrap';
import { createLogger } from './logger';

const logger = createLogger();

( async () => {
	const sdk = ensureAdminAngieSdk();

	try {
		await registerProfileMenuAbility( sdk, { refreshSessionInfo: fetchAdminSessionToken } );
	} catch ( error ) {
		logger.error( 'Failed to register the profile menu MCP server', {
			error: error instanceof Error ? error.message : String( error ),
		} );
	}

	try {
		await loadAbilitiesReader( sdk );
	} catch ( error ) {
		logger.error( 'Failed to register abilities reader MCP servers', {
			error: error instanceof Error ? error.message : String( error ),
		} );
	}
} )();
