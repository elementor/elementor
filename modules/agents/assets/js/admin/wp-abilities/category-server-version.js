export const DEFAULT_CATEGORY_SERVER_VERSION = '1.0.0';

/* eslint-disable no-bitwise */
function hashStringToBase36( value ) {
	let hash = 0;

	for ( let index = 0; index < value.length; index += 1 ) {
		hash = ( ( hash << 5 ) - hash ) + value.charCodeAt( index );
		hash |= 0;
	}

	return Math.abs( hash ).toString( 36 );
}
/* eslint-enable no-bitwise */

function buildCategoryServerVersionFromAbilities( abilities ) {
	if ( 0 === abilities.length ) {
		return DEFAULT_CATEGORY_SERVER_VERSION;
	}

	const signature = abilities
		.map( ( ability ) => [
			ability.name,
			ability.mcpType,
			ability.uri ?? '',
			ability.version ?? '',
			ability.annotations.lastModified ?? '',
		].join( '\0' ) )
		.sort()
		.join( '\n' );

	return `1.${ abilities.length }.${ hashStringToBase36( signature ) }`;
}

export function resolveCategoryServerVersion( abilities, categoryVersion ) {
	if ( categoryVersion && categoryVersion.trim().length > 0 ) {
		return categoryVersion.trim();
	}

	return buildCategoryServerVersionFromAbilities( abilities );
}
