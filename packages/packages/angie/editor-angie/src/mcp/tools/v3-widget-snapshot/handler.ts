import { CONVERT_WIDGET_WORKFLOW } from './convert-workflow';
import { classifyConvertibility, type Convertibility, notConvertibleInstructions } from './convertibility';

const TOOL_NAME = 'v3-widget-snapshot';

const MAX_HTML_LENGTH = 20000;
const MAX_CSS_LENGTH = 20000;
const MAX_RULES_LENGTH = 20000;
const MAX_COMPUTED_NODES = 40;
const MAX_TEXT_LENGTH = 400;

const UI_ONLY_CONTROL_TYPES = new Set( [
	'section',
	'tab',
	'tabs',
	'heading',
	'raw_html',
	'popover_toggle',
	'divider',
	'notice',
	'alert',
	'deprecated_notice',
	'button',
	'hidden',
] );

/**
 * Computed properties worth sending for every node of the rendered widget. Anything else the agent can
 * infer from the HTML and the widget's own CSS; this list is what the browser resolves from the theme,
 * the widget's base stylesheet and the kit, which the element's settings never show.
 */
const COMPUTED_PROPERTIES = [
	'display',
	'flex-direction',
	'align-items',
	'justify-content',
	'gap',
	'width',
	'max-width',
	'padding',
	'margin',
	'color',
	'background-color',
	'background-image',
	'font-family',
	'font-size',
	'font-weight',
	'font-style',
	'line-height',
	'letter-spacing',
	'text-align',
	'text-transform',
	'text-decoration-line',
	'border-width',
	'border-style',
	'border-color',
	'border-radius',
	'box-shadow',
	'opacity',
	'fill',
	'object-fit',
	'transition-duration',
];

const DEFAULT_COMPUTED_VALUES = new Set( [
	'',
	'none',
	'normal',
	'auto',
	'0px',
	'0px 0px 0px 0px',
	'rgba(0, 0, 0, 0)',
	'start',
	'stretch',
	'static',
	'visible',
	'0s',
	'nowrap',
	'1',
	'row',
	'block',
	'inline',
	'fill',
] );

const EDITOR_ONLY_SELECTORS = [
	'.elementor-element-overlay',
	'.elementor-editor-element-settings',
	'.elementor-sortable-placeholder',
	'.elementor-empty-view',
	'.elementor-inline-editing + .elementor-inline-editing-toolbar',
	'script',
	'style',
];

const EDITOR_ONLY_ATTRIBUTES = [ 'data-model-cid', 'contenteditable', 'spellcheck', 'draggable' ];

const EDITOR_ONLY_CLASS_PREFIXES = [
	'elementor-element-edit-mode',
	'elementor-element-editable',
	'elementor-inline-editing',
	'ui-',
];

type ElementorControl = {
	type?: string;
	label?: string;
	section?: string;
	tab?: string;
	default?: unknown;
	responsive?: unknown;
	selectors?: Record< string, string >;
};

type ElementorContainer = {
	id: string;
	model: {
		get: ( key: string ) => unknown;
		getTitle?: () => string;
	};
	settings?: {
		controls?: Record< string, ElementorControl >;
		get?: ( controlName: string ) => unknown;
	};
	view?: {
		$el?: ArrayLike< HTMLElement >;
		controlsCSSParser?: {
			stylesheet?: { toString: () => string };
		};
	};
};

type ElementorWindow = {
	elementor?: {
		getContainer?: ( id: string ) => ElementorContainer | null | undefined;
		helpers?: { isAtomicWidget?: ( model: unknown ) => boolean };
		widgetsCache?: Record< string, { title?: string; controls?: Record< string, ElementorControl > } >;
		documents?: { getCurrent?: () => { id?: number } | undefined };
	};
};

export type WidgetSnapshotSetting = {
	name: string;
	label: string;
	type: string;
	section: string;
	value: unknown;
};

export type WidgetSnapshotComputedNode = {
	path: string;
	text?: string;
	styles: Record< string, string >;
};

export type WidgetSnapshotResult = {
	elementId: string;
	documentId: number | null;
	widgetType: string;
	widgetTitle: string;
	settings: WidgetSnapshotSetting[];
	html: string;
	css: string;
	/** Stylesheet rules that apply to the widget's nodes, with the @keyframes they use: the widget's own frontend CSS. */
	rules: string;
	computed: WidgetSnapshotComputedNode[];
	truncated: string[];
	/** Whether a saved atomic widget can stand in for this widget, decided before anything is built. */
	convertibility: Convertibility;
	/** The conversion workflow for the agent, or what to tell the user when it cannot convert. */
	instructions: string;
};

export type WidgetSnapshotToolParams = {
	elementId: string;
};

const getElementor = () => ( window as unknown as ElementorWindow ).elementor;

const isEmptyValue = ( value: unknown ): boolean => {
	if ( null === value || undefined === value || '' === value ) {
		return true;
	}

	if ( Array.isArray( value ) ) {
		return 0 === value.length;
	}

	if ( 'object' === typeof value ) {
		const record = value as Record< string, unknown >;
		const keys = Object.keys( record );

		if ( 0 === keys.length ) {
			return true;
		}

		// Sizes and dimensions are "empty" when they carry a unit but no number.
		if ( keys.includes( 'size' ) && isEmptyValue( record.size ) && ! keys.includes( 'top' ) ) {
			return true;
		}

		// Images and icons are empty when they point nowhere.
		if ( keys.includes( 'url' ) && isEmptyValue( record.url ) && ! keys.includes( 'value' ) ) {
			return true;
		}

		if ( keys.includes( 'value' ) && keys.includes( 'library' ) && isEmptyValue( record.value ) ) {
			return true;
		}
	}

	return false;
};

const isSameValue = ( value: unknown, other: unknown ): boolean => {
	try {
		return JSON.stringify( value ) === JSON.stringify( other );
	} catch {
		return value === other;
	}
};

export const resolveV3Widget = ( elementId: string ) => {
	const elementor = getElementor();

	if ( ! elementor?.getContainer ) {
		throw new Error( 'Elementor editor is not available.' );
	}

	const container = elementor.getContainer( elementId );

	if ( ! container ) {
		throw new Error( `Element with ID ${ elementId } not found.` );
	}

	if ( 'widget' !== container.model.get( 'elType' ) ) {
		throw new Error( `Element "${ elementId }" is not a widget. ${ TOOL_NAME } reads V3 widgets only.` );
	}

	if ( elementor.helpers?.isAtomicWidget?.( container.model ) ) {
		throw new Error(
			`Element "${ elementId }" is already an atomic element and is not supported by ${ TOOL_NAME }.`
		);
	}

	return { elementor, container };
};

/**
 * The settings the user changed, with the label and section the panel shows, so the agent can tell
 * content from style and read the widget the way its author sees it.
 *
 * @param container
 */
export const collectSettings = ( container: ElementorContainer ): WidgetSnapshotSetting[] => {
	const controls = container.settings?.controls ?? {};
	const settings: WidgetSnapshotSetting[] = [];

	Object.entries( controls ).forEach( ( [ name, control ] ) => {
		const type = control.type ?? '';

		if ( UI_ONLY_CONTROL_TYPES.has( type ) || name.startsWith( '_' ) ) {
			return;
		}

		const value = container.settings?.get?.( name );

		if ( isEmptyValue( value ) || isSameValue( value, control.default ) ) {
			return;
		}

		settings.push( {
			name,
			label: String( control.label ?? name ),
			type,
			section: String( control.section ?? '' ),
			value,
		} );
	} );

	return settings;
};

const stripEditorMarkup = ( root: HTMLElement ): HTMLElement => {
	const clone = root.cloneNode( true ) as HTMLElement;

	EDITOR_ONLY_SELECTORS.forEach( ( selector ) => {
		clone.querySelectorAll( selector ).forEach( ( node ) => node.remove() );
	} );

	[ clone, ...Array.from( clone.querySelectorAll( '*' ) ) ].forEach( ( node ) => {
		EDITOR_ONLY_ATTRIBUTES.forEach( ( attribute ) => node.removeAttribute( attribute ) );

		Array.from( node.classList ).forEach( ( className ) => {
			if ( EDITOR_ONLY_CLASS_PREFIXES.some( ( prefix ) => className.startsWith( prefix ) ) ) {
				node.classList.remove( className );
			}
		} );

		if ( 0 === node.classList.length ) {
			node.removeAttribute( 'class' );
		}
	} );

	return clone;
};

const truncate = ( value: string, max: number, truncated: string[], label: string ): string => {
	if ( value.length <= max ) {
		return value;
	}

	truncated.push( label );

	return value.slice( 0, max );
};

const nodePath = ( node: Element, root: Element ): string => {
	const parts: string[] = [];
	let current: Element | null = node;

	while ( current && current !== root ) {
		const classes = Array.from( current.classList )
			.filter( ( className ) => ! className.startsWith( 'elementor-element-' ) )
			.slice( 0, 2 );
		const label = classes.length
			? `${ current.tagName.toLowerCase() }.${ classes.join( '.' ) }`
			: current.tagName.toLowerCase();

		parts.unshift( label );
		current = current.parentElement;
	}

	return parts.join( ' > ' ) || root.tagName.toLowerCase();
};

const ownText = ( node: Element ): string | undefined => {
	const text = Array.from( node.childNodes )
		.filter( ( child ) => Node.TEXT_NODE === child.nodeType )
		.map( ( child ) => child.textContent?.trim() ?? '' )
		.filter( Boolean )
		.join( ' ' );

	if ( ! text ) {
		return undefined;
	}

	return text.length > MAX_TEXT_LENGTH ? `${ text.slice( 0, MAX_TEXT_LENGTH ) }…` : text;
};

/**
 * What the browser resolved for each node: theme, widget base styles and kit defaults included,
 * which neither the settings nor the element's own CSS show. Default-looking values are dropped.
 *
 * @param root
 * @param truncated
 */
export const collectComputedStyles = ( root: HTMLElement, truncated: string[] ): WidgetSnapshotComputedNode[] => {
	const view = root.ownerDocument.defaultView;

	if ( ! view?.getComputedStyle ) {
		return [];
	}

	const nodes = [ root, ...Array.from( root.querySelectorAll( '*' ) ) ].filter( ( node ) => {
		const tag = node.tagName.toLowerCase();

		return (
			! [ 'script', 'style', 'path', 'g', 'defs', 'use' ].includes( tag ) &&
			! node.closest( EDITOR_ONLY_SELECTORS[ 0 ] )
		);
	} );

	if ( nodes.length > MAX_COMPUTED_NODES ) {
		truncated.push( `computed (${ nodes.length } nodes, first ${ MAX_COMPUTED_NODES } sent)` );
	}

	return nodes.slice( 0, MAX_COMPUTED_NODES ).map( ( node ) => {
		const computed = view.getComputedStyle( node );
		const styles: Record< string, string > = {};

		COMPUTED_PROPERTIES.forEach( ( property ) => {
			const value = computed.getPropertyValue( property ).trim();

			if ( ! DEFAULT_COMPUTED_VALUES.has( value ) ) {
				styles[ property ] = value;
			}
		} );

		const entry: WidgetSnapshotComputedNode = { path: nodePath( node, root ), styles };
		const text = ownText( node );

		if ( text ) {
			entry.text = text;
		}

		return entry;
	} );
};

const STYLE_RULE = 1;
const MEDIA_RULE = 4;
const KEYFRAMES_RULE = 7;
const SUPPORTS_RULE = 12;
const PSEUDO_SELECTOR = /::?[a-zA-Z-]+(\([^)]*\))?/g;
const EDITOR_ONLY_SELECTOR = /elementor-editor|edit-mode|elementor-element-overlay|elementor-empty/;

const selectorHits = ( root: HTMLElement, selectorText: string ): boolean =>
	selectorText.split( ',' ).some( ( selector ) => {
		if ( EDITOR_ONLY_SELECTOR.test( selector ) ) {
			return false;
		}

		const plain = selector.replace( PSEUDO_SELECTOR, '' ).trim();

		if ( ! plain ) {
			return false;
		}

		try {
			return root.matches( plain ) || Boolean( root.querySelector( plain ) );
		} catch {
			return false;
		}
	} );

/**
 * The CSS rules of the loaded stylesheets that apply to the widget's nodes, with the @keyframes those
 * rules use. This is the widget's own frontend CSS (animations included), which the settings CSS and the
 * computed styles do not show.
 *
 * @param root
 * @param truncated
 */
export const collectMatchedCss = ( root: HTMLElement, truncated: string[] ): string => {
	const rules: string[] = [];
	const keyframes = new Map< string, string >();

	const visit = ( list: CSSRuleList ) => {
		Array.from( list ).forEach( ( rule ) => {
			if ( KEYFRAMES_RULE === rule.type ) {
				keyframes.set( ( rule as CSSKeyframesRule ).name, rule.cssText );
			} else if ( MEDIA_RULE === rule.type || SUPPORTS_RULE === rule.type ) {
				visit( ( rule as CSSGroupingRule ).cssRules );
			} else if ( STYLE_RULE === rule.type && selectorHits( root, ( rule as CSSStyleRule ).selectorText ) ) {
				rules.push( rule.cssText );
			}
		} );
	};

	Array.from( root.ownerDocument.styleSheets ).forEach( ( sheet ) => {
		try {
			visit( sheet.cssRules );
		} catch {
			// A cross-origin stylesheet hides its rules.
		}
	} );

	const rulesText = rules.join( '\n' );
	const usedKeyframes = Array.from( keyframes.entries() )
		.filter( ( [ name ] ) =>
			new RegExp( `(^|[\\s,:])${ name.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' ) }([\\s,;]|$)` ).test( rulesText )
		)
		.map( ( [ , text ] ) => text );

	return truncate( [ ...rules, ...usedKeyframes ].join( '\n' ), MAX_RULES_LENGTH, truncated, 'rules' );
};

export const getWidgetSnapshot = ( { elementId }: WidgetSnapshotToolParams ): WidgetSnapshotResult => {
	const { elementor, container } = resolveV3Widget( elementId );
	const widgetType = String( container.model.get( 'widgetType' ) ?? '' );
	const widgetTitle = elementor.widgetsCache?.[ widgetType ]?.title ?? container.model.getTitle?.() ?? widgetType;
	const truncated: string[] = [];
	const root = container.view?.$el?.[ 0 ];

	let html = '';
	let rules = '';
	let computed: WidgetSnapshotComputedNode[] = [];

	if ( root ) {
		html = truncate( stripEditorMarkup( root ).outerHTML, MAX_HTML_LENGTH, truncated, 'html' );
		rules = collectMatchedCss( root, truncated );
		computed = collectComputedStyles( root, truncated );
	}

	const css = truncate(
		container.view?.controlsCSSParser?.stylesheet?.toString() ?? '',
		MAX_CSS_LENGTH,
		truncated,
		'css'
	);

	const settings = collectSettings( container );
	const convertibility = classifyConvertibility( {
		widgetType,
		settings,
		html,
		dynamic: container.settings?.get?.( '__dynamic__' ),
	} );

	return {
		elementId,
		documentId: elementor.documents?.getCurrent?.()?.id ?? null,
		widgetType,
		widgetTitle: String( widgetTitle ),
		settings,
		html,
		css,
		rules,
		computed,
		truncated,
		convertibility,
		instructions:
			'convertible' === convertibility.status
				? CONVERT_WIDGET_WORKFLOW
				: notConvertibleInstructions( String( widgetTitle ), convertibility.reasons ),
	};
};

export const handleWidgetSnapshotTool = async ( params: WidgetSnapshotToolParams ): Promise< WidgetSnapshotResult > => {
	if ( ! params?.elementId ) {
		throw new Error( 'elementId is required.' );
	}

	return getWidgetSnapshot( params );
};
