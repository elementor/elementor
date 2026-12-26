import {
	collectHiddenLabelsIn,
	collectScreenLabels,
	getSectionBody,
	SCREEN_REGIONS,
	type ScreenLabelEntry,
	type ScreenRegionId,
} from './screen-labels';

export type ResolvedTarget = {
	entry: ScreenLabelEntry;
	/** The matched control: what a `clickBeforeNext` step clicks. */
	element: Element;
	/** The box to highlight: the whole field or row the label belongs to, never just the text. */
	highlight: Element;
	/** How the target was matched; the tool reports it so the AI can tighten a loose match. */
	match: 'handle' | 'exact' | 'case-insensitive' | 'contains' | 'loose';
};

type ParsedHandle = { region: ScreenRegionId; label: string; index: number | null };

const REGION_IDS = new Set< string >( SCREEN_REGIONS.map( ( region ) => region.id ) );

/** Substring matches on very short labels hit almost anything, so they need a few characters. */
const MIN_CONTAINS_LENGTH = 3;

/** A field row or a section header is never taller than this; anything taller is a container. */
const MAX_ROW_HEIGHT = 200;

const MAX_CLIMB = 6;

const FIELD_CONTROL_SELECTOR = [
	'input',
	'select',
	'textarea',
	'button',
	'[role="combobox"]',
	'[role="switch"]',
	'[role="checkbox"]',
	'[role="radio"]',
	'[role="slider"]',
	'[role="button"]',
	'[contenteditable="true"]',
].join( ', ' );

/**
 * `panel:Items per page#0` → region, label and occurrence. Anything else is a plain label.
 * @param target Step target string.
 */
export const parseHandle = ( target: string ): ParsedHandle | null => {
	const match = /^([a-z-]+):(.+?)(?:#(\d+))?$/.exec( target.trim() );

	if ( ! match || ! REGION_IDS.has( match[ 1 ] ) ) {
		return null;
	}

	return {
		region: match[ 1 ] as ScreenRegionId,
		label: match[ 2 ].trim(),
		index: undefined === match[ 3 ] ? null : Number( match[ 3 ] ),
	};
};

const byRegionFirst = ( region: ScreenRegionId | null ) => ( a: ScreenLabelEntry, b: ScreenLabelEntry ) => {
	if ( ! region || a.region === b.region ) {
		return 0;
	}

	if ( a.region === region ) {
		return -1;
	}

	return b.region === region ? 1 : 0;
};

/** Words the AI tends to add around a label ("Create variable" for "Add variable", "Variables tab" for "Variables"). */
const LEADING_FILLER = new Set( [
	'add',
	'create',
	'new',
	'open',
	'insert',
	'choose',
	'select',
	'pick',
	'click',
	'press',
	'go',
	'to',
	'the',
	'a',
	'an',
] );
const TRAILING_FILLER = new Set( [
	'button',
	'tab',
	'section',
	'panel',
	'icon',
	'field',
	'option',
	'menu',
	'link',
	'toggle',
	'switch',
	'card',
] );

/**
 * A label with its filler words stripped: what the user would call the thing. A word walk, not a regular
 * expression, so it stays linear on any input.
 * @param label Label text.
 */
export const looseLabel = ( label: string ): string => {
	const words = label.toLowerCase().trim().split( /\s+/ );
	let start = 0;
	let end = words.length;

	while ( start < end && LEADING_FILLER.has( words[ start ] ) ) {
		start++;
	}

	while ( end > start && TRAILING_FILLER.has( words[ end - 1 ] ) ) {
		end--;
	}

	return words.slice( start, end ).join( ' ' );
};

const pickByLabel = (
	entries: ScreenLabelEntry[],
	label: string,
	region: ScreenRegionId | null
): Omit< ResolvedTarget, 'element' | 'highlight' > | null => {
	const lower = label.toLowerCase();
	const loose = looseLabel( label );
	const strategies: Array< [ ResolvedTarget[ 'match' ], ( entry: ScreenLabelEntry ) => boolean ] > = [
		[ 'exact', ( entry ) => entry.label === label ],
		[ 'case-insensitive', ( entry ) => entry.label.toLowerCase() === lower ],
		[ 'contains', ( entry ) => lower.length >= MIN_CONTAINS_LENGTH && entry.label.toLowerCase().includes( lower ) ],
		[ 'loose', ( entry ) => loose.length >= MIN_CONTAINS_LENGTH && looseLabel( entry.label ) === loose ],
	];

	// A handle names a region on purpose: the same word in another region is a different thing ("Heading" is a
	// card in the elements panel and a row in the Structure panel), so the search never leaves that region.
	const scoped = region ? entries.filter( ( entry ) => entry.region === region ) : entries;

	for ( const [ match, predicate ] of strategies ) {
		const candidates = scoped.filter( predicate ).sort( byRegionFirst( region ) );

		if ( candidates.length ) {
			return { entry: candidates[ 0 ], match };
		}
	}

	return null;
};

const height = ( element: Element ): number => element.getBoundingClientRect().height || 0;

const CAPTION_SELECTOR = 'label, legend, h1, h2, h3, h4, h5, h6, [role="heading"]';

/**
 * Another field's caption inside the node means the node is a group of fields, never one field's row.
 * @param container
 * @param element
 */
const containsOtherCaption = ( container: Element, element: Element ): boolean => {
	return Array.from( container.querySelectorAll( CAPTION_SELECTOR ) ).some( ( caption ) => {
		if ( caption === element || element.contains( caption ) ) {
			return false;
		}

		// An outlined input draws its notch with a legend of its own; that is part of the field, not a caption.
		const insideControl = caption.parentElement?.closest( FIELD_CONTROL_SELECTOR + ', fieldset' );

		if ( insideControl && container.contains( insideControl ) ) {
			return false;
		}

		return ( caption.textContent ?? '' ).replace( /[\u200B\s]/g, '' ).length > 0;
	} );
};

const containsOtherControl = ( container: Element, element: Element ): boolean => {
	return Array.from( container.querySelectorAll( FIELD_CONTROL_SELECTOR ) ).some(
		( control ) => control !== element && ! element.contains( control )
	);
};

const rowIsComplete = (
	node: Element,
	element: Element,
	kind: ScreenLabelEntry[ 'kind' ],
	forControl: Element | null
): boolean => {
	if ( 'section' === kind ) {
		return ( node.textContent ?? '' ).trim().length > 0;
	}

	if ( forControl ) {
		return node.contains( forControl );
	}

	return containsOtherControl( node, element );
};

const getPanelOfHeading = ( heading: Element ): Element | null => {
	const header = heading.closest( 'header' );
	const panel = header?.parentElement;

	if ( ! header || ! panel || panel.matches( '#elementor-panel, aside, body' ) ) {
		return null;
	}

	return height( panel ) > height( header ) ? panel : null;
};

/**
 * The element a tour should highlight for a label. A text label (Classes, Font family) is only the caption of a
 * field, so the highlight climbs to the row that also holds the field's control; a section header's toggle climbs
 * to the full header row. Buttons, tabs, inputs and menu items are already their own box.
 * @param entry Matched screen label.
 */
export const getHighlightElement = ( entry: ScreenLabelEntry ): Element => {
	const { element, kind } = entry;

	if ( ! [ 'control', 'heading', 'section' ].includes( kind ) ) {
		return element;
	}

	// A section toggle that carries its own visible text already is the header row.
	if ( 'section' === kind && ( element.textContent ?? '' ).trim() ) {
		return element;
	}

	// A panel's title names the whole panel (Variables, Edit Button): light the panel, not its header strip.
	const panel = 'heading' === kind ? getPanelOfHeading( element ) : null;

	if ( panel ) {
		return panel;
	}

	const forControl = 'control' === kind ? ( element as HTMLLabelElement ).control : null;
	let candidate: Element = element;
	let node = element.parentElement;

	for ( let level = 0; node && level < MAX_CLIMB; level++, node = node.parentElement ) {
		if ( node.matches( '#elementor-panel, aside, header, [role="dialog"], [role="menu"]' ) ) {
			break;
		}

		if ( height( node ) > MAX_ROW_HEIGHT ) {
			break;
		}

		// Sizes lie while a popover is still animating open, so a group of fields is also told apart by its captions.
		if ( 'section' !== kind && containsOtherCaption( node, element ) ) {
			break;
		}

		const completesRow = rowIsComplete( node, element, kind, forControl );

		if ( completesRow ) {
			candidate = node;

			if ( 'section' === kind ) {
				break;
			}
		}
	}

	return candidate;
};

/**
 * Resolve a step target (a handle from `screen-labels`, or a plain label) against what is on screen now.
 * Handle first (its region and index), then exact, case-insensitive, substring and loose (filler words such as
 * "Create", "tab" ignored) label matches inside the handle's region; a plain label searches every region and the first visible match in reading order wins.
 * @param target  Handle or label.
 * @param entries Labels on screen; collected now by default.
 */
export const resolveTarget = (
	target: string,
	entries: ScreenLabelEntry[] = collectScreenLabels()
): ResolvedTarget | null => {
	const trimmed = ( target ?? '' ).trim();

	if ( ! trimmed ) {
		return null;
	}

	const handle = parseHandle( trimmed );

	if ( handle ) {
		const sameLabel = entries.filter(
			( entry ) => entry.region === handle.region && entry.label.toLowerCase() === handle.label.toLowerCase()
		);
		const byIndex = null === handle.index ? sameLabel[ 0 ] : sameLabel[ handle.index ] ?? sameLabel[ 0 ];

		if ( byIndex ) {
			return {
				entry: byIndex,
				element: byIndex.element,
				highlight: getHighlightElement( byIndex ),
				match: 'handle',
			};
		}
	}

	const picked = pickByLabel( entries, handle?.label ?? trimmed, handle?.region ?? null );

	return picked ? { ...picked, element: picked.entry.element, highlight: getHighlightElement( picked.entry ) } : null;
};

/**
 * The collapsed section header whose body holds the target: a tour step on a field inside a closed section
 * opens that section on arrival instead of reporting the field missing.
 * @param target
 * @param entries
 */
export const findSectionHiding = (
	target: string,
	entries: ScreenLabelEntry[] = collectScreenLabels()
): Element | null => {
	const closed = entries.filter( ( entry ) => 'section' === entry.kind && false === entry.expanded );

	for ( const header of closed ) {
		const body = getSectionBody( header.element );

		if ( ! body ) {
			continue;
		}

		if ( resolveTarget( target, collectHiddenLabelsIn( header.region, body ) ) ) {
			return header.element;
		}
	}

	return null;
};
