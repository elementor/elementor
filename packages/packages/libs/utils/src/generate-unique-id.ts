const RANDOM_SUFFIX_LENGTH = 7;
const RANDOM_VALUES_COUNT = 2;
const BASE_36 = 36;

function generateRandomSuffix(): string {
	const values = crypto.getRandomValues( new Uint32Array( RANDOM_VALUES_COUNT ) );

	return Array.from( values, ( value ) => value.toString( BASE_36 ) )
		.join( '' )
		.padEnd( RANDOM_SUFFIX_LENGTH, '0' )
		.substring( 0, RANDOM_SUFFIX_LENGTH );
}

export function generateUniqueId( prefix: string = '' ): string {
	const prefixStr = prefix ? `${ prefix }-` : '';

	return `${ prefixStr }${ Date.now() }-${ generateRandomSuffix() }`;
}
