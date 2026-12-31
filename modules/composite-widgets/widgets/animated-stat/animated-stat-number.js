/**
 * Writing the stat's number, the same way the server prints it (`Animated_Stat_Number` in PHP), so the count ends on
 * the text the page already shows. Both sides are tested against one fixture.
 */

const NO_BREAK_SPACE = '\u00a0';
const LEFT_TO_RIGHT_MARK = '\u200e';

const SEPARATORS = Object.freeze( {
	comma: ',',
	period: '.',
	space: NO_BREAK_SPACE,
	apostrophe: "'",
	none: '',
} );

const DEFAULT_SEPARATOR = 'comma';

// More decimal places than a stat needs; it also keeps a float's rounding noise out.
const MAX_PLACES = 6;

const TRAILING_ZEROS = /\.?0+$/;
const THOUSANDS_GROUPS = /\B(?=(\d{3})+$)/g;
const RIGHT_TO_LEFT_LETTERS = /[\p{Script=Hebrew}\p{Script=Arabic}]/u;

/**
 * @param {string} setting The separator setting's value.
 * @return {string} The character between groups of thousands.
 */
export const separatorFor = ( setting ) => SEPARATORS[ setting ] ?? SEPARATORS[ DEFAULT_SEPARATOR ];

/**
 * @param {*}      value    A setting's value.
 * @param {number} fallback
 * @return {number} The setting's number, or the fallback when it isn't one.
 */
export const toNumber = ( value, fallback = 0 ) => {
	const isNumeric = 'number' === typeof value || ( 'string' === typeof value && '' !== value.trim() );
	const number = isNumeric ? Number( value ) : NaN;

	return Number.isFinite( number ) ? number : fallback;
};

/**
 * @param {number} value
 * @return {number} The decimal places the number was typed with: `4.95` has 2, `12500` has none.
 */
export const places = ( value ) => {
	const fixed = Math.abs( value ).toFixed( MAX_PLACES ).replace( TRAILING_ZEROS, '' );
	const dot = fixed.indexOf( '.' );

	return -1 === dot ? 0 : fixed.length - dot - 1;
};

/**
 * The count shows the decimal places of whichever of its numbers has more, so it doesn't change width on the way.
 *
 * @param {number} start
 * @param {number} end
 * @return {number}
 */
export const placesFor = ( start, end ) => Math.max( places( start ), places( end ) );

/**
 * @param {string} separator
 * @return {string} The decimal mark: the one the separator leaves free.
 */
export const decimalMarkFor = ( separator ) => ( '.' === separator ? ',' : '.' );

/**
 * The value with the decimal places and the separator. On a right-to-left row a minus sign gets a left-to-right mark,
 * so it stays in front of the digits.
 *
 * @param {number}  value
 * @param {number}  decimalPlaces From `placesFor()`.
 * @param {string}  separator     From `separatorFor()`.
 * @param {boolean} isRtl
 * @return {string}
 */
export const formatNumber = ( value, decimalPlaces, separator, isRtl = false ) => {
	const fixed = Math.abs( value ).toFixed( decimalPlaces );
	const pieces = fixed.split( '.' );
	const integer = pieces[ 0 ];
	const fraction = pieces[ 1 ];
	const isNegative = value < 0 && Number( fixed ) !== 0;
	const sign = isNegative ? ( isRtl ? LEFT_TO_RIGHT_MARK : '' ) + '-' : '';
	const grouped = integer.replace( THOUSANDS_GROUPS, separator );

	return sign + grouped + ( fraction ? decimalMarkFor( separator ) + fraction : '' );
};

/**
 * A Hebrew or Arabic letter in the row turns it right to left; otherwise it reads left to right, so `98%` and `$1.2M`
 * keep their order on a right-to-left page.
 *
 * @param {string} text
 * @return {boolean}
 */
export const isRightToLeft = ( text ) => RIGHT_TO_LEFT_LETTERS.test( text );
