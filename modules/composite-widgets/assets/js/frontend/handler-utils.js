const MS_IN_SECOND = 1000;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * The class states the styles know (`Style_States` in PHP), for handlers that move them.
 */
export const STATE_CLASSES = Object.freeze( {
	CURRENT: 'e--current',
	LEAVING: 'e--leaving',
	PLAYING: 'e--playing',
	PAUSED: 'e--paused',
	SELECTED: 'e--selected',
	EXPANDED: 'e--expanded',
} );

export const isEditMode = () => Boolean( window.elementorFrontend?.isEditMode?.() );

export const prefersReducedMotion = () => Boolean( window.matchMedia?.( REDUCED_MOTION_QUERY ).matches );

/**
 * A time setting (a Size prop in `s` or `ms`) in seconds, or 0 when it isn't one.
 *
 * @param {{size: number|string, unit: string}|*} value
 * @return {number}
 */
export const getSeconds = ( value ) => {
	const { size, unit } = value && 'object' === typeof value ? value : {};
	const seconds = Number( size ) / ( 'ms' === unit ? MS_IN_SECOND : 1 );

	return Number.isFinite( seconds ) ? Math.max( 0, seconds ) : 0;
};
