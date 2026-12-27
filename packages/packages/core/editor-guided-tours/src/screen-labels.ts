export type ScreenRegionId = 'app-bar' | 'sidebar' | 'panel' | 'structure' | 'popup';

export type ScreenLabelKind =
	| 'tab'
	| 'section'
	| 'button'
	| 'link'
	| 'select'
	| 'toggle'
	| 'input'
	| 'control'
	| 'heading'
	| 'menu-item';

export type ScreenLabel = {
	/** Stable address the AI can hand back: `<region>:<label>#<index>`. */
	handle: string;
	region: ScreenRegionId;
	label: string;
	kind: ScreenLabelKind;
	expanded?: boolean;
	selected?: boolean;
	disabled?: boolean;
};

export type ScreenLabelEntry = ScreenLabel & { element: Element };

type RegionDefinition = { id: ScreenRegionId; selectors: string[]; description: string };

/**
 * Editor chrome regions, in reading order. Only the first visible root of each region is scanned, except popups,
 * which may be several (a menu over a dialog).
 */
export const SCREEN_REGIONS: RegionDefinition[] = [
	{
		id: 'app-bar',
		selectors: [ '#elementor-editor-wrapper-v2 > header', 'header.MuiAppBar-root' ],
		description: 'Top bar: document title, device switcher, structure, publish.',
	},
	{
		id: 'sidebar',
		selectors: [ '#elementor-editor-wrapper-v2 aside.e-editor-sidebar' ],
		description: 'Left icon rail: Add Element, Design System, Components, Site content, Page Settings, History.',
	},
	{
		id: 'panel',
		selectors: [ '#elementor-panel' ],
		description:
			'The side panel: elements panel, or the editing panel of the selected element (tabs, sections, controls).',
	},
	{
		id: 'structure',
		selectors: [ '#elementor-navigator' ],
		description: 'Structure (navigator) panel listing the elements of the page.',
	},
	{
		id: 'popup',
		selectors: [
			'.MuiPopover-root',
			'.MuiDialog-root',
			'.MuiDrawer-modal',
			'[role="dialog"]',
			'[role="menu"]',
			'[role="listbox"]',
			'.elementor-context-menu',
		],
		description: 'Open menus, dialogs and dropdowns.',
	},
];

/** Never part of a tour: the preview iframe, the AI panel, and the tour popover. */
const EXCLUDED_SELECTOR = [
	'#elementor-preview',
	'aside[aria-label="Angie"]',
	'.driver-popover',
	'.driver-overlay',
	'.elementor-guided-tour-target',
	'script',
	'style',
	'template',
].join( ', ' );

const INTERACTIVE_SELECTOR = [
	'button',
	'a[href]',
	'input',
	'select',
	'textarea',
	'summary',
	'[role="button"]',
	'[role="tab"]',
	'[role="menuitem"]',
	'.elementor-context-menu-list__item',
	'[role="menuitemcheckbox"]',
	'[role="menuitemradio"]',
	'[role="option"]',
	'[role="switch"]',
	'[role="checkbox"]',
	'[role="radio"]',
	'[role="combobox"]',
	'[role="link"]',
	'[role="treeitem"]',
	'.elementor-navigator__item',
].join( ', ' );

/** Rows of the Structure panel carry their name in a child span, next to icons with screen-reader text. */
const STRUCTURE_ROW_TITLE_SELECTOR = '.elementor-navigator__element__title__text';

const TEXT_SELECTOR = 'h1, h2, h3, h4, h5, h6, label, legend, [role="heading"]';

/** A popover or dialog that an item renders inside its own markup is a different thing, not part of its name. */
const NESTED_SURFACE_SELECTOR = '[role="dialog"], [role="tooltip"], .MuiPopover-root, .MuiPopper-root';

/**
 * The element's own text: text nodes that do not sit inside a nested control or popover, so a list item that
 * renders its edit popover inline is still named by its title alone.
 * @param element
 */
const getOwnText = ( element: Element ): string => {
	const walker = element.ownerDocument.createTreeWalker( element, NodeFilter.SHOW_TEXT );
	const parts: string[] = [];

	for ( let node = walker.nextNode(); node; node = walker.nextNode() ) {
		let nested = false;

		for ( let parent = node.parentElement; parent && parent !== element; parent = parent.parentElement ) {
			if ( parent.matches( INTERACTIVE_SELECTOR ) || parent.matches( NESTED_SURFACE_SELECTOR ) ) {
				nested = true;
				break;
			}
		}

		if ( ! nested ) {
			parts.push( node.textContent ?? '' );
		}
	}

	return parts.join( ' ' );
};

const MAX_LABEL_LENGTH = 80;

export const normalizeLabel = ( text: string | null | undefined ): string => {
	return ( text ?? '' ).replace( /\s+/g, ' ' ).trim().slice( 0, MAX_LABEL_LENGTH );
};

const isVisible = ( element: Element ): boolean => {
	if ( ! ( element instanceof HTMLElement ) && ! ( element instanceof SVGElement ) ) {
		return false;
	}

	if ( 'true' === element.getAttribute( 'aria-hidden' ) || element.hasAttribute( 'hidden' ) ) {
		return false;
	}

	const rect = element.getBoundingClientRect();

	if ( rect.width <= 0 || rect.height <= 0 ) {
		return false;
	}

	const style = window.getComputedStyle( element );

	return 'none' !== style.display && 'hidden' !== style.visibility && ! isClipped( element, rect );
};

/**
 * A control inside a collapsed section keeps a box of its own while its container is clipped to zero height,
 * so a rect check alone would call it visible.
 * @param element Element to check.
 * @param rect    Its bounding rect.
 */
const isClipped = ( element: Element, rect: DOMRect ): boolean => {
	let ancestor = element.parentElement;

	while ( ancestor && ancestor !== element.ownerDocument.body ) {
		const { overflow, overflowX, overflowY } = window.getComputedStyle( ancestor );

		if ( [ overflow, overflowX, overflowY ].some( ( value ) => 'visible' !== value && '' !== value ) ) {
			const box = ancestor.getBoundingClientRect();

			if (
				rect.bottom <= box.top ||
				rect.top >= box.bottom ||
				rect.right <= box.left ||
				rect.left >= box.right
			) {
				return true;
			}
		}

		ancestor = ancestor.parentElement;
	}

	return false;
};

const isExcluded = ( element: Element ): boolean => Boolean( element.closest( EXCLUDED_SELECTOR ) );

const getLabelledByText = ( element: Element ): string => {
	const ids = element.getAttribute( 'aria-labelledby' )?.split( /\s+/ ).filter( Boolean ) ?? [];

	return ids.map( ( id ) => element.ownerDocument.getElementById( id )?.textContent ?? '' ).join( ' ' );
};

const getAssociatedLabelText = ( element: Element ): string => {
	const input = element as HTMLInputElement;
	const labels = 'labels' in input ? input.labels : null;

	if ( labels?.length ) {
		return Array.from( labels )
			.map( ( label ) => label.textContent ?? '' )
			.join( ' ' );
	}

	return element.getAttribute( 'placeholder' ) ?? '';
};

export const getElementLabel = ( element: Element ): string => {
	const ariaLabel = normalizeLabel( element.getAttribute( 'aria-label' ) );

	if ( ariaLabel ) {
		return ariaLabel;
	}

	const structureTitle = element.classList.contains( 'elementor-navigator__item' )
		? normalizeLabel( element.querySelector( STRUCTURE_ROW_TITLE_SELECTOR )?.textContent )
		: '';

	if ( structureTitle ) {
		return structureTitle;
	}

	const labelledBy = normalizeLabel( getLabelledByText( element ) );

	if ( labelledBy ) {
		return labelledBy;
	}

	if ( [ 'INPUT', 'SELECT', 'TEXTAREA' ].includes( element.tagName ) ) {
		return normalizeLabel( getAssociatedLabelText( element ) );
	}

	const title = normalizeLabel( element.getAttribute( 'title' ) );

	return normalizeLabel( getOwnText( element ) ) || normalizeLabel( element.textContent ) || title;
};

/**
 * driver.js sets aria-expanded on the element it highlights; that is the tour's state, not the control's.
 * @param element
 */
const hasOwnExpandedState = ( element: Element ): boolean =>
	element.hasAttribute( 'aria-expanded' ) && 'driver-popover-content' !== element.getAttribute( 'aria-controls' );

/**
 * The body a header controls through `aria-controls` (the Style tab's sections have no `aria-expanded`; their
 * state is whether that body is shown).
 * @param element
 */
export const getControlledRegion = ( element: Element ): Element | null => {
	const id = element.getAttribute( 'aria-controls' );

	if ( ! id || 'driver-popover-content' === id ) {
		return null;
	}

	const region = element.ownerDocument.getElementById( id );

	return region && region !== element && ! region.contains( element ) ? region : null;
};

/**
 * Some sections drop their body from the DOM while collapsed, so the id alone marks the header.
 * @param element
 */
const hasControlsId = ( element: Element ): boolean => {
	const id = element.getAttribute( 'aria-controls' );

	return Boolean( id ) && 'driver-popover-content' !== id;
};

const isDisclosureHeader = ( element: Element ): boolean => hasOwnExpandedState( element ) || hasControlsId( element );

/**
 * The body a collapsed section would show: its controlled region, else the element right after it.
 * @param header
 */
export const getSectionBody = ( header: Element ): Element | null =>
	getControlledRegion( header ) ?? header.nextElementSibling;

const getKind = ( element: Element ): ScreenLabelKind => {
	const role = element.getAttribute( 'role' );
	const tag = element.tagName;
	const inputType = ( element as HTMLInputElement ).type;

	if ( 'tab' === role ) {
		return 'tab';
	}

	if ( isDisclosureHeader( element ) && ( 'BUTTON' === tag || 'button' === role || 'SUMMARY' === tag ) ) {
		return 'section';
	}

	if ( 'combobox' === role || 'SELECT' === tag ) {
		return 'select';
	}

	if ( [ 'switch', 'checkbox', 'radio' ].includes( role ?? '' ) || [ 'checkbox', 'radio' ].includes( inputType ) ) {
		return 'toggle';
	}

	if ( 'INPUT' === tag || 'TEXTAREA' === tag ) {
		return 'input';
	}

	if ( [ 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'option', 'treeitem' ].includes( role ?? '' ) ) {
		return 'menu-item';
	}

	if ( 'A' === tag || 'link' === role ) {
		return 'link';
	}

	if ( 'LABEL' === tag || 'LEGEND' === tag ) {
		return 'control';
	}

	if ( /^H[1-6]$/.test( tag ) || 'heading' === role ) {
		return 'heading';
	}

	return 'button';
};

const getBooleanAttribute = ( element: Element, name: string ): boolean | undefined => {
	const value = element.getAttribute( name );

	return null === value ? undefined : 'true' === value;
};

const getState = ( element: Element ): Pick< ScreenLabel, 'expanded' | 'selected' | 'disabled' > => {
	const selected =
		getBooleanAttribute( element, 'aria-selected' ) ??
		getBooleanAttribute( element, 'aria-pressed' ) ??
		getBooleanAttribute( element, 'aria-checked' ) ??
		( ( element as HTMLInputElement ).checked ? true : undefined );
	const disabled =
		( element as HTMLButtonElement ).disabled || 'true' === element.getAttribute( 'aria-disabled' )
			? true
			: undefined;

	let expanded: boolean | undefined;

	if ( hasOwnExpandedState( element ) ) {
		expanded = getBooleanAttribute( element, 'aria-expanded' );
	} else if ( hasControlsId( element ) ) {
		const controlled = getControlledRegion( element );

		expanded = Boolean( controlled ) && isVisible( controlled as Element );
	}

	return { expanded, selected, disabled };
};

const getRegionRoots = ( region: RegionDefinition, doc: Document ): Element[] => {
	const roots: Element[] = [];

	for ( const selector of region.selectors ) {
		const matches = Array.from( doc.querySelectorAll( selector ) ).filter(
			( root ) => isVisible( root ) && ! isExcluded( root )
		);

		roots.push( ...matches );

		if ( roots.length && 'popup' !== region.id ) {
			break;
		}
	}

	return roots;
};

/**
 * A text element duplicates an interactive one when either wraps the other with the same label
 * (an icon button's tooltip span, a section heading inside its toggle).
 * @param element     Text element to check.
 * @param label       Its normalized label.
 * @param interactive Interactive entries already collected.
 */
const duplicatesInteractive = ( element: Element, label: string, interactive: ScreenLabelEntry[] ): boolean => {
	return interactive.some(
		( entry ) => entry.label === label && ( entry.element.contains( element ) || element.contains( entry.element ) )
	);
};

const collectRegionEntries = (
	region: RegionDefinition,
	roots: Element[],
	includeHidden = false
): ScreenLabelEntry[] => {
	const shown = ( element: Element ) => includeHidden || isVisible( element );
	const entries: ScreenLabelEntry[] = [];
	const seen = new Set< Element >();
	const interactive: ScreenLabelEntry[] = [];

	const add = ( element: Element, kind: ScreenLabelKind ) => {
		const label = getElementLabel( element );

		if ( ! label || seen.has( element ) ) {
			return null;
		}

		seen.add( element );
		const entry: ScreenLabelEntry = { handle: '', region: region.id, label, kind, ...getState( element ), element };
		entries.push( entry );

		return entry;
	};

	for ( const root of roots ) {
		for ( const element of Array.from( root.querySelectorAll( INTERACTIVE_SELECTOR ) ) ) {
			if ( ! shown( element ) || isExcluded( element ) ) {
				continue;
			}

			const entry = add( element, getKind( element ) );

			if ( entry ) {
				interactive.push( entry );
			}
		}
	}

	for ( const root of roots ) {
		for ( const element of Array.from( root.querySelectorAll( TEXT_SELECTOR ) ) ) {
			if ( ! shown( element ) || isExcluded( element ) || seen.has( element ) ) {
				continue;
			}

			const label = getElementLabel( element );

			if ( ! label || duplicatesInteractive( element, label, interactive ) ) {
				continue;
			}

			add( element, getKind( element ) );
		}
	}

	// Restore DOM order across the two passes so "first match" means what a user sees first.
	entries.sort( ( a, b ) => {
		const position = a.element.compareDocumentPosition( b.element );

		// eslint-disable-next-line no-bitwise
		if ( position & Node.DOCUMENT_POSITION_FOLLOWING ) {
			return -1;
		}

		// eslint-disable-next-line no-bitwise
		return position & Node.DOCUMENT_POSITION_PRECEDING ? 1 : 0;
	} );

	const counters = new Map< string, number >();

	for ( const entry of entries ) {
		const key = entry.label.toLowerCase();
		const index = counters.get( key ) ?? 0;

		counters.set( key, index + 1 );
		entry.handle = `${ entry.region }:${ entry.label }#${ index }`;
	}

	return entries;
};

/**
 * Everything labelled in the editor chrome right now, grouped by region, with its element.
 * The preview iframe and the AI panel are never scanned.
 * @param doc Document to scan; the editor document by default.
 */
export const collectScreenLabels = ( doc: Document = document ): ScreenLabelEntry[] => {
	return SCREEN_REGIONS.flatMap( ( region ) => {
		const roots = getRegionRoots( region, doc );

		return roots.length ? collectRegionEntries( region, roots ) : [];
	} );
};

/**
 * The labels inside one element, shown or not: used to look behind a collapsed section header.
 * @param regionId
 * @param root
 */
export const collectHiddenLabelsIn = ( regionId: ScreenRegionId, root: Element ): ScreenLabelEntry[] => {
	const region = SCREEN_REGIONS.find( ( item ) => item.id === regionId );

	return region ? collectRegionEntries( region, [ root ], true ) : [];
};

export const toScreenLabel = ( { element, ...label }: ScreenLabelEntry ): ScreenLabel => label;
