import { createLogger } from './logger';
import { listAbilities, listAbilityCategories } from './wp-abilities-client';
import { UNCATEGORIZED_ABILITY_CATEGORY } from './types';

const logger = createLogger();

const DEFAULT_LIST_PER_PAGE = 100;

function resolveTotalPages( first, perPage ) {
	if ( 'number' === typeof first.totalPages && first.totalPages >= 1 ) {
		return first.totalPages;
	}

	if ( 'number' === typeof first.totalItems && first.totalItems >= 0 && perPage > 0 ) {
		return Math.max( 1, Math.ceil( first.totalItems / perPage ) );
	}

	return null;
}

async function fetchAllPaginated( fetchPage, pageFailureLogMessage, perPage = DEFAULT_LIST_PER_PAGE ) {
	const first = await fetchPage();
	if ( ! first.supported ) {
		return { supported: false, items: [], skippedCount: 0 };
	}

	const collected = [ ...first.items ];
	let skippedCount = first.skipped.length;
	const totalPages = resolveTotalPages( first, perPage );
	let previousPageSize = first.items.length;
	let page = 2;

	while ( true ) {
		if ( totalPages !== null ) {
			if ( page > totalPages ) {
				break;
			}
		} else if ( previousPageSize < perPage ) {
			break;
		}

		try {
			const next = await fetchPage( page );
			if ( ! next.supported ) {
				break;
			}
			collected.push( ...next.items );
			skippedCount += next.skipped.length;
			previousPageSize = next.items.length;
			page += 1;
		} catch ( error ) {
			logger.warn( pageFailureLogMessage, {
				page,
				totalPages,
				collectedSoFar: collected.length,
				error: error instanceof Error ? error.message : String( error ),
			} );
			break;
		}
	}

	return {
		supported: true,
		items: collected,
		skippedCount,
		totalItems: first.totalItems ?? collected.length,
		totalPages: totalPages ?? Math.max( 1, page - 1 ),
	};
}

export function resolveCategorySlug( ability ) {
	const slug = ability.category.trim();
	return slug.length > 0 ? slug : UNCATEGORIZED_ABILITY_CATEGORY;
}

export function groupAbilitiesByCategory( abilities ) {
	const grouped = new Map();

	for ( const ability of abilities ) {
		const slug = resolveCategorySlug( ability );
		const existing = grouped.get( slug );
		if ( existing ) {
			existing.push( ability );
		} else {
			grouped.set( slug, [ ability ] );
		}
	}

	return grouped;
}

export function indexCategoriesBySlug( categories ) {
	const index = new Map();
	for ( const category of categories ) {
		index.set( category.slug, category );
	}
	return index;
}

export async function fetchAllAbilities( params = {} ) {
	const perPage = params.per_page ?? DEFAULT_LIST_PER_PAGE;
	const result = await fetchAllPaginated(
		async ( page ) => {
			const response = await listAbilities( {
				category: params.category,
				per_page: perPage,
				...( page !== undefined ? { page } : {} ),
			} );
			return {
				supported: response.supported,
				items: response.abilities,
				skipped: response.skipped,
				totalItems: response.totalItems,
				totalPages: response.totalPages,
			};
		},
		'Failed to fetch a page of WP abilities; continuing with the abilities collected so far',
		perPage,
	);

	return {
		supported: result.supported,
		abilities: result.items,
		skippedCount: result.skippedCount,
		totalItems: result.totalItems,
		totalPages: result.totalPages,
	};
}

export async function fetchAllAbilityCategories() {
	const result = await fetchAllPaginated(
		async ( page ) => {
			const response = await listAbilityCategories( {
				per_page: DEFAULT_LIST_PER_PAGE,
				...( page !== undefined ? { page } : {} ),
			} );
			return {
				supported: response.supported,
				items: response.categories,
				skipped: response.skipped,
				totalItems: response.totalItems,
				totalPages: response.totalPages,
			};
		},
		'Failed to fetch a page of WP ability categories; continuing with categories collected so far',
		DEFAULT_LIST_PER_PAGE,
	);

	return {
		supported: result.supported,
		categories: result.items,
		skippedCount: result.skippedCount,
		totalItems: result.totalItems,
		totalPages: result.totalPages,
	};
}
