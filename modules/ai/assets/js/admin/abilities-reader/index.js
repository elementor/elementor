import { ensureAdminAngieSdk } from './shared-admin-angie-sdk';
import { loadAbilitiesReader } from './abilities-reader-bootstrap';
import { createLogger } from './logger';

const logger = createLogger();

( async () => {
	const sdk = ensureAdminAngieSdk();

	try {
		await loadAbilitiesReader( sdk );
	} catch ( error ) {
		logger.error( 'Failed to register abilities reader MCP servers', {
			error: error instanceof Error ? error.message : String( error ),
		} );
	}
} )();
