const FIXED_DECIMALS = 2;

const toFixed = ( value ) => Number( value ).toFixed( FIXED_DECIMALS );

/**
 * Flat-tangent cubic Bezier through points (same shape as the score-over-time prototype).
 * Control points sit at the midpoint X with vertical tangents held flat between neighbors.
 *
 * @param {{ x: number, y: number }[]} points
 * @return {string} SVG path `d` attribute.
 */
export const buildMonotoneCubicPath = ( points ) => {
	if ( ! Array.isArray( points ) || 0 === points.length ) {
		return '';
	}

	const [ first, ...rest ] = points;
	let path = `M${ toFixed( first.x ) } ${ toFixed( first.y ) }`;

	for ( let index = 0; index < rest.length; index++ ) {
		const previous = 0 === index ? first : rest[ index - 1 ];
		const current = rest[ index ];
		const midX = toFixed( ( previous.x + current.x ) / 2 );

		path += `C${ midX } ${ toFixed( previous.y ) } ${ midX } ${ toFixed( current.y ) } ${ toFixed( current.x ) } ${ toFixed( current.y ) }`;
	}

	return path;
};

/**
 * Close a score line path into an area down to baselineY.
 *
 * @param {string} linePath
 * @param {number} startX
 * @param {number} endX
 * @param {number} baselineY
 * @return {string}
 */
export const buildAreaPath = ( linePath, startX, endX, baselineY ) => {
	if ( ! linePath ) {
		return '';
	}

	return `${ linePath }L${ toFixed( endX ) } ${ toFixed( baselineY ) }L${ toFixed( startX ) } ${ toFixed( baselineY ) }Z`;
};

export const mapScoresToPoints = ( scores, { x0, x1, y0, y1, minScore = 0, maxScore = 100 } ) => {
	if ( ! Array.isArray( scores ) || 0 === scores.length ) {
		return [];
	}

	const spanX = x1 - x0 || 1;
	const spanY = y0 - y1 || 1;
	const scoreSpan = maxScore - minScore || 1;
	const lastIndex = scores.length - 1;

	return scores.map( ( score, index ) => {
		const ratio = 0 === lastIndex ? 0 : index / lastIndex;
		const normalized = ( Number( score ) - minScore ) / scoreSpan;

		return {
			x: x0 + ( ratio * spanX ),
			y: y0 - ( normalized * spanY ),
		};
	} );
};
