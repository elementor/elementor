import { registerWidgetHandler } from '@elementor/frontend-handlers';
import { getSeconds, isEditMode, prefersReducedMotion } from '../../assets/js/frontend/handler-utils';
import { startCount } from './animated-stat-count';
import { formatNumber, isRightToLeft, placesFor, separatorFor, toNumber } from './animated-stat-number';

const WIDGET_ID = 'elementor/core/animated-stat';

// The size control can't hold limits, so they are kept here: motion always stops within 5 seconds (WCAG 2.2.2).
const MIN_DURATION_SECONDS = 0.5;
const MAX_DURATION_SECONDS = 4;
const MAX_DELAY_SECONDS = 1;

const OPPOSITE_ALIGN = { start: 'end', end: 'start', left: 'right', right: 'left' };
const OPPOSITE_JUSTIFY = { normal: 'flex-end', 'flex-start': 'flex-end', 'flex-end': 'flex-start' };

// A part that renders again in the editor tells its widget with this event, which bubbles.
const PART_RENDERED_EVENT = 'elementor/element/rendered';

const clamp = ( value, min, max ) => Math.min( max, Math.max( min, value ) );

const resetAlign = ( row ) => {
	row.style.textAlign = '';
	row.style.justifyContent = '';
};

/**
 * A row that reads in the other direction than the widget, like `98%` on a Hebrew page, would align its wrapped lines
 * to its own start. They follow the widget's alignment instead: the parts on each line, and the text inside a part.
 *
 * @param {HTMLElement} row
 * @param {HTMLElement} element
 */
const alignWithWidget = ( row, element ) => {
	resetAlign( row );

	const rowStyle = getComputedStyle( row );

	if ( rowStyle.direction !== getComputedStyle( element ).direction ) {
		row.style.textAlign = OPPOSITE_ALIGN[ rowStyle.textAlign ] ?? '';
		row.style.justifyContent = OPPOSITE_JUSTIFY[ rowStyle.justifyContent ] ?? '';
	}
};

/**
 * The stat's parts and numbers. On the page, the row's direction is the one the server printed. In the editor it comes
 * from the text being edited: the number part shows only digits, so the prefix and suffix decide it.
 *
 * @param {Object}                          settings
 * @param {function(string): HTMLElement[]} getParts
 * @return {Object|null} Null without the row or the number part.
 */
const readStat = ( settings, getParts ) => {
	// Indexes, not destructuring, keep the bundle free of the transpiler's array helpers.
	const row = getParts( 'row' )[ 0 ];
	const number = getParts( 'number' )[ 0 ];

	if ( ! row || ! number ) {
		return null;
	}

	const start = toNumber( settings.start );
	const end = toNumber( settings.end );
	const separator = separatorFor( settings.separator );
	const decimalPlaces = placesFor( start, end );
	const isRtl = isEditMode() ? isRightToLeft( row.textContent ) : 'rtl' === row.dir;

	return { row, number, start, end, isRtl, format: ( value ) => formatNumber( value, decimalPlaces, separator, isRtl ) };
};

/**
 * The editor shows the row as the server prints it on the page (its reading direction, the end number in the number
 * part) and doesn't count. A part the user edits renders again, so the row is shown again after each one.
 *
 * @param {HTMLElement}                     element
 * @param {Object}                          settings
 * @param {AbortSignal}                     signal
 * @param {function(string): HTMLElement[]} getParts
 */
const showInEditor = ( element, settings, signal, getParts ) => {
	let frame = null;

	const show = () => {
		const stat = readStat( settings, getParts );

		if ( ! stat ) {
			return;
		}

		stat.row.dir = stat.isRtl ? 'rtl' : 'ltr';
		stat.number.textContent = stat.format( stat.end );
		alignWithWidget( stat.row, element );
	};

	show();

	element.addEventListener( PART_RENDERED_EVENT, () => {
		cancelAnimationFrame( frame );
		frame = requestAnimationFrame( show );
	}, { signal } );

	signal.addEventListener( 'abort', () => cancelAnimationFrame( frame ), { once: true } );
};

/**
 * Sets the widget up: its row as the server prints it, then the count from the start number to the end number. The
 * server prints the end number, so without the handler, with reduced motion and in the editor, that's what shows.
 *
 * @param {Object}                          params
 * @param {HTMLElement}                     params.element
 * @param {Object}                          params.settings
 * @param {AbortSignal}                     params.signal
 * @param {function(string): HTMLElement[]} params.getParts
 * @param {Function}                        params.fireEvent
 * @return {(function(): void)|undefined} Cleanup.
 */
const setUp = ( { element, settings, signal, getParts, fireEvent } ) => {
	if ( isEditMode() ) {
		showInEditor( element, settings, signal, getParts );

		return undefined;
	}

	const stat = readStat( settings, getParts );

	if ( ! stat ) {
		return undefined;
	}

	alignWithWidget( stat.row, element );

	if ( prefersReducedMotion() || stat.start === stat.end ) {
		return () => resetAlign( stat.row );
	}

	// Fields one by one: an object spread brings the transpiler's helpers into the bundle.
	const stopCount = startCount( {
		element,
		row: stat.row,
		number: stat.number,
		start: stat.start,
		end: stat.end,
		format: stat.format,
		duration: clamp( getSeconds( settings.duration ), MIN_DURATION_SECONDS, MAX_DURATION_SECONDS ),
		delay: clamp( getSeconds( settings.delay ), 0, MAX_DELAY_SECONDS ),
		signal,
		fireEvent,
	} );

	// The handlers' lifecycle aborts the signal, then calls this.
	return () => {
		stopCount();
		resetAlign( stat.row );
	};
};

registerWidgetHandler( WIDGET_ID, setUp );
