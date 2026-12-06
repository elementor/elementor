// `feature_1_icon` → "Feature 1 icon": the layer name of a part that has none of its own.
export function humanizePartName( part: string ): string {
	const words = part.split( '_' ).filter( Boolean ).join( ' ' );

	return words.charAt( 0 ).toUpperCase() + words.slice( 1 );
}
