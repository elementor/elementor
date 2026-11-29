import {
	fetchAllAbilities,
	fetchAllAbilityCategories,
	groupAbilitiesByCategory,
	indexCategoriesBySlug,
} from './abilities-catalog';
import { createCategoryMcpServer } from './category-server-factory';
import { buildCategoryServerCapabilities } from './ability-registration/category-server-capabilities';
import {
	buildCategorySdkServerName,
	buildCategoryServerTitle,
	toCategoryServerMetadata,
} from './category-server-metadata';
import { resolveCategoryServerVersion } from './category-server-version';
import { createLogger } from './logger';

const logger = createLogger();

export async function loadWpAbilitiesMcpServers( sdk ) {
	let catalog;
	try {
		catalog = await fetchAllAbilities();
	} catch ( error ) {
		logger.error( 'Failed to fetch WP abilities catalog at boot; no category servers will be registered', {
			error: error instanceof Error ? error.message : String( error ),
		} );
		return;
	}

	const abilities = catalog.abilities;

	if ( ! catalog.supported || 0 === abilities.length ) {
		return;
	}

	let categoryMetaResult;
	try {
		categoryMetaResult = await fetchAllAbilityCategories();
	} catch ( error ) {
		logger.warn( 'Failed to fetch WP ability categories; using ability slugs for server metadata', {
			error: error instanceof Error ? error.message : String( error ),
		} );
		categoryMetaResult = { supported: false, categories: [], skippedCount: 0 };
	}

	const categoryMeta = categoryMetaResult.supported
		? indexCategoriesBySlug( categoryMetaResult.categories )
		: new Map();

	const grouped = groupAbilitiesByCategory( abilities );

	for ( const [ slug, categoryAbilities ] of grouped ) {
		if ( 0 === categoryAbilities.length ) {
			continue;
		}

		const meta = categoryMeta.get( slug );
		if ( ! meta && categoryMetaResult.supported ) {
			logger.warn( 'Ability category slug not found in categories registry; registering server with slug as label', {
				slug,
			} );
		}

		const serverName = buildCategorySdkServerName( slug );

		try {
			const metadata = toCategoryServerMetadata( slug, meta?.label, meta?.description );
			const version = resolveCategoryServerVersion( categoryAbilities, meta?.version );
			const server = createCategoryMcpServer( { ...metadata, abilities: categoryAbilities, version } );
			sdk.registerServer( {
				name: serverName,
				version,
				description: meta?.description || buildCategoryServerTitle( metadata.label ),
				server,
				capabilities: buildCategoryServerCapabilities( categoryAbilities ),
			} );
		} catch ( error ) {
			logger.error( 'Failed to register wp-abilities category server', {
				slug,
				error: error instanceof Error ? error.message : String( error ),
			} );
		}
	}
}
