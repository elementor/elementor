import { buildCompositeWidgetId, createMockElement } from 'test-utils';
import {
	createElements,
	removeElements,
	updateElementSettings,
	type V1Element,
	type V1ElementData,
	type V1ElementModelProps,
} from '@elementor/editor-elements';
import { __deleteStore as deleteStore } from '@elementor/store';

import { mirrorChildrenToModel } from '../../__tests__/mirror-children-to-model';
import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import { WIDGET_STRUCTURE_ORIGIN } from '../../closed-structure/widget-structure-origin';
import {
	type CompositeWidgetDefinition,
	type CompositeWidgetRepeater,
	type CompositeWidgetTemplateNode,
} from '../../types';
import { getHiddenPartSettings, isPartEnabled, setPartEnabled, updatePartSettings } from '../part-toggle';

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	createElements: jest.fn(),
	removeElements: jest.fn(),
	updateElementSettings: jest.fn(),
	getElementLabel: jest.fn( () => 'Pricing card' ),
} ) );

const PRICING_CARD_ID = buildCompositeWidgetId( 'pricing-card' );

const FEATURE_PROTOTYPE: CompositeWidgetTemplateNode = {
	elType: 'e-flexbox',
	part: 'feature',
	elements: [
		{ elType: 'widget', widgetType: 'e-svg', part: 'feature_icon' },
		{
			elType: 'widget',
			widgetType: 'e-paragraph',
			part: 'feature_text',
			settings: { paragraph: { $$type: 'escaped-html', value: 'Default feature' } },
		},
	],
};

const FEATURES_REPEATER: CompositeWidgetRepeater = {
	repeater: 'features',
	label: 'Features',
	item: 'feature',
	container: 'features',
	item_fields: [ { label: 'Text', target: { part: 'feature_text', prop: 'paragraph' } } ],
	list_fields: [ { label: 'List icon', target: { part: 'feature_icon', prop: 'svg' }, removable: true } ],
	prototype: FEATURE_PROTOTYPE,
	min: 1,
	max: 10,
};

const PRICING_CARD_DEFINITION: CompositeWidgetDefinition = {
	id: PRICING_CARD_ID,
	version: 1,
	source: 'code',
	stage: 'published',
	title: 'Pricing card',
	template: {
		elType: 'e-flexbox',
		part: 'root',
		elements: [
			{
				elType: 'widget',
				widgetType: 'e-paragraph',
				part: 'badge',
				settings: { paragraph: { $$type: 'escaped-html', value: 'Most popular' } },
			},
			{
				elType: 'e-flexbox',
				part: 'header',
				elements: [
					{
						elType: 'widget',
						widgetType: 'e-paragraph',
						part: 'eyebrow',
						settings: { paragraph: { $$type: 'escaped-html', value: 'Plan' } },
					},
					{
						elType: 'widget',
						widgetType: 'e-heading',
						part: 'title',
						settings: { title: { $$type: 'escaped-html', value: 'Pro' } },
					},
					{
						elType: 'widget',
						widgetType: 'e-paragraph',
						part: 'subtitle',
						settings: { paragraph: { $$type: 'escaped-html', value: 'Best for teams' } },
					},
				],
			},
			{
				elType: 'widget',
				widgetType: 'e-paragraph',
				part: 'price',
				settings: { paragraph: { $$type: 'escaped-html', value: '$29 / month' } },
			},
			{
				elType: 'e-flexbox',
				part: 'features',
				elements: [
					{
						elType: 'widget',
						widgetType: 'e-heading',
						part: 'features_header',
						settings: { title: { $$type: 'escaped-html', value: 'Included' } },
					},
					FEATURE_PROTOTYPE,
					{
						elType: 'widget',
						widgetType: 'e-paragraph',
						part: 'features_footer',
						settings: { paragraph: { $$type: 'escaped-html', value: 'Cancel anytime' } },
					},
				],
			},
			{
				elType: 'widget',
				widgetType: 'e-button',
				part: 'button',
				settings: { text: { $$type: 'escaped-html', value: 'Get started' } },
			},
		],
	},
	general: [
		{
			section: 'Content',
			fields: [
				{ label: 'Badge', target: { part: 'badge', prop: 'paragraph' }, removable: true },
				{ label: 'Eyebrow', target: { part: 'eyebrow', prop: 'paragraph' }, removable: true },
				{ label: 'Title', target: { part: 'title', prop: 'title' }, removable: { part: 'header' } },
				{ label: 'Subtitle', target: { part: 'subtitle', prop: 'paragraph' }, removable: true },
				{ label: 'Price', target: { part: 'price', prop: 'paragraph' }, removable: true },
				{
					label: 'Features header',
					target: { part: 'features_header', prop: 'title' },
					removable: true,
				},
				{
					label: 'Features footer',
					target: { part: 'features_footer', prop: 'paragraph' },
					removable: true,
				},
				{
					label: 'Button',
					removable: { part: 'button' },
					fields: [
						{ label: 'Button text', target: { part: 'button', prop: 'text' } },
						{ label: 'Button link', target: { part: 'button', prop: 'link' } },
					],
				},
			],
		},
		FEATURES_REPEATER,
	],
};

type TreeFixture = {
	elements: Map< string, V1Element >;
	root: V1Element;
	badge: V1Element;
	header: V1Element;
	eyebrow: V1Element;
	title: V1Element;
	subtitle: V1Element;
	price: V1Element;
	features: V1Element;
	featuresHeader: V1Element;
	featuresFooter: V1Element;
	items: V1Element[];
	icons: V1Element[];
	texts: V1Element[];
	button: V1Element;
};

function setupTreeFixture(): TreeFixture {
	const elements = new Map< string, V1Element >();

	const add = ( model: Partial< V1ElementModelProps > & { id: string }, parent?: V1Element, at?: number ) => {
		const element = mirrorChildrenToModel( createMockElement( { model, parent } ) );

		elements.set( model.id, element );

		if ( parent?.children ) {
			if ( undefined === at ) {
				parent.children.push( element );
			} else {
				parent.children.splice( at, 0, element );
			}
		}

		return element;
	};

	const materializeTree = ( data: V1ElementData, parent: V1Element, at?: number ): V1Element => {
		const { elements: childElements = [], ...rest } = data;
		const created = add( { ...rest, id: rest.id }, parent, at );

		childElements.forEach( ( child ) => materializeTree( child, created ) );

		return created;
	};

	jest.mocked( removeElements ).mockImplementation( ( { elementIds } ) => {
		elementIds.forEach( ( id ) => {
			const container = elements.get( id );

			if ( ! container?.parent?.children ) {
				return;
			}

			const index = container.parent.children.indexOf( container );

			if ( index >= 0 ) {
				container.parent.children.splice( index, 1 );
			}

			elements.delete( id );
		} );

		return { removedElements: [] };
	} );

	jest.mocked( createElements ).mockImplementation( ( { elements: items } ) => {
		items.forEach( ( { container, model, options } ) => {
			if ( model ) {
				materializeTree( model as unknown as V1ElementData, container, options?.at );
			}
		} );

		return { createdElements: [] };
	} );

	const document = add( { id: 'document', elType: 'document' } );
	const root = add(
		{ id: 'root', elType: 'e-flexbox', part: 'root', widget: { id: PRICING_CARD_ID, version: 1 } },
		document
	);
	const badge = add(
		{
			id: 'badge-1',
			elType: 'widget',
			widgetType: 'e-paragraph',
			part: 'badge',
			isLocked: true,
			settings: { paragraph: { $$type: 'escaped-html', value: 'Custom VIP badge' } },
			styles: {
				's-badge': {
					id: 's-badge',
					label: 'local',
					type: 'class',
					variants: [],
				},
			},
		},
		root
	);
	const header = add( { id: 'header-1', elType: 'e-flexbox', part: 'header', isLocked: true }, root );
	const eyebrow = add(
		{ id: 'eyebrow-1', elType: 'widget', widgetType: 'e-paragraph', part: 'eyebrow', isLocked: true },
		header
	);
	const title = add(
		{ id: 'title-1', elType: 'widget', widgetType: 'e-heading', part: 'title', isLocked: true },
		header
	);
	const subtitle = add(
		{
			id: 'subtitle-1',
			elType: 'widget',
			widgetType: 'e-paragraph',
			part: 'subtitle',
			isLocked: true,
			settings: { paragraph: { $$type: 'escaped-html', value: 'Tailored subtitle' } },
		},
		header
	);
	const price = add(
		{ id: 'price-1', elType: 'widget', widgetType: 'e-paragraph', part: 'price', isLocked: true },
		root
	);
	const features = add( { id: 'features-1', elType: 'e-flexbox', part: 'features', isLocked: true }, root );
	const featuresHeader = add(
		{ id: 'features-header-1', elType: 'widget', widgetType: 'e-heading', part: 'features_header', isLocked: true },
		features
	);
	const items = [ 0, 1 ].map( ( index ) =>
		add( { id: `feature-${ index }`, elType: 'e-flexbox', part: 'feature', isLocked: true }, features )
	);
	const icons = items.map( ( item, index ) =>
		add(
			{
				id: `feature-icon-${ index }`,
				elType: 'widget',
				widgetType: 'e-svg',
				part: 'feature_icon',
				isLocked: true,
				settings: {
					svg: { $$type: 'string', value: `icon-${ index }` },
				},
			},
			item
		)
	);
	const texts = items.map( ( item, index ) =>
		add(
			{ id: `feature-text-${ index }`, elType: 'widget', widgetType: 'e-paragraph', part: 'feature_text' },
			item
		)
	);
	const featuresFooter = add(
		{
			id: 'features-footer-1',
			elType: 'widget',
			widgetType: 'e-paragraph',
			part: 'features_footer',
			isLocked: true,
		},
		features
	);
	const button = add(
		{
			id: 'button-1',
			elType: 'widget',
			widgetType: 'e-button',
			part: 'button',
			isLocked: true,
			settings: { text: { $$type: 'escaped-html', value: 'Buy now' } },
		},
		root
	);

	setCompositeWidgetDefinitions( { [ PRICING_CARD_ID ]: PRICING_CARD_DEFINITION } );

	( window as unknown as { elementor: unknown } ).elementor = {
		getContainer: jest.fn( ( id: string ) => elements.get( id ) ),
	};

	return {
		elements,
		root,
		badge,
		header,
		eyebrow,
		title,
		subtitle,
		price,
		features,
		featuresHeader,
		featuresFooter,
		items,
		icons,
		texts,
		button,
	};
}

describe( 'part toggle (isPartEnabled / setPartEnabled)', () => {
	let fixture: TreeFixture;

	beforeEach( () => {
		sessionStorage.clear();
		fixture = setupTreeFixture();
	} );

	afterEach( () => {
		deleteStore();
		delete ( window as unknown as { elementor?: unknown } ).elementor;
		sessionStorage.clear();
		jest.clearAllMocks();
	} );

	it( 'reports presence in the tree for root, nested, and repeater parts', () => {
		// Assert.
		expect( isPartEnabled( fixture.root.id, 'badge' ) ).toBe( true );
		expect( isPartEnabled( fixture.root.id, 'subtitle' ) ).toBe( true );
		expect( isPartEnabled( fixture.header.id, 'subtitle' ) ).toBe( true );
		expect( isPartEnabled( fixture.root.id, 'feature_icon' ) ).toBe( true );
		expect( isPartEnabled( fixture.items[ 0 ].id, 'feature_icon' ) ).toBe( true );
		expect( isPartEnabled( 'missing-id', 'badge' ) ).toBe( false );
		expect( isPartEnabled( fixture.root.id, 'unknown_part' ) ).toBe( false );
	} );

	it( 'reports a part of an item that has a model but has not rendered yet', () => {
		// Arrange.
		const [ pendingItem ] = fixture.items;
		fixture.elements.delete( pendingItem.id );
		( window as unknown as { $e: unknown } ).$e = {
			components: {
				get: () => ( {
					utils: { findModelById: ( id: string ) => ( id === pendingItem.id ? pendingItem.model : null ) },
				} ),
			},
		};

		// Assert.
		expect( isPartEnabled( pendingItem.id, 'feature_icon' ) ).toBe( true );

		delete ( window as unknown as { $e?: unknown } ).$e;
	} );

	it( 'removes a part with WIDGET_STRUCTURE_ORIGIN, stashes its snapshot, and restores the exact same element', () => {
		// Act: switch off.
		setPartEnabled( fixture.root.id, 'badge', false );

		// Assert: removed and stashed under parentId + widget-parts + part.
		expect( removeElements ).toHaveBeenCalledTimes( 1 );
		expect( removeElements ).toHaveBeenCalledWith(
			expect.objectContaining( {
				elementIds: [ 'badge-1' ],
				origin: WIDGET_STRUCTURE_ORIGIN,
			} )
		);
		expect( isPartEnabled( fixture.root.id, 'badge' ) ).toBe( false );
		expect( sessionStorage.getItem( 'elementor/editor-state/root/widget-parts/badge' ) ).not.toBeNull();

		// Act: switch back on.
		setPartEnabled( fixture.root.id, 'badge', true );

		// Assert: restored with same id, content, styles, and template position.
		expect( createElements ).toHaveBeenCalledTimes( 1 );
		const [ { elements, origin } ] = jest.mocked( createElements ).mock.calls[ 0 ];

		expect( origin ).toBe( WIDGET_STRUCTURE_ORIGIN );
		expect( elements ).toHaveLength( 1 );
		expect( elements[ 0 ].container ).toBe( fixture.root );
		expect( elements[ 0 ].options?.at ).toBe( 0 );
		expect( elements[ 0 ].model ).toEqual(
			expect.objectContaining( {
				id: 'badge-1',
				part: 'badge',
				settings: { paragraph: { $$type: 'escaped-html', value: 'Custom VIP badge' } },
				styles: {
					's-badge': {
						id: 's-badge',
						label: 'local',
						type: 'class',
						variants: [],
					},
				},
			} )
		);
		expect( isPartEnabled( fixture.root.id, 'badge' ) ).toBe( true );
	} );

	it( 'falls back to the template default with fresh ids and locked parts when no stash exists', () => {
		// Arrange: simulate a duplicated/pasted widget where badge is absent and sessionStorage has no stash.
		setPartEnabled( fixture.root.id, 'badge', false );
		sessionStorage.clear();
		jest.mocked( createElements ).mockClear();

		// Act.
		setPartEnabled( fixture.root.id, 'badge', true );

		// Assert.
		const [ { elements, origin } ] = jest.mocked( createElements ).mock.calls[ 0 ];
		const model = elements[ 0 ].model as unknown as V1ElementData;

		expect( origin ).toBe( WIDGET_STRUCTURE_ORIGIN );
		expect( model.id ).toEqual( expect.any( String ) );
		expect( model.id ).not.toBe( 'badge-1' );
		expect( model.part ).toBe( 'badge' );
		expect( model.isLocked ).toBe( true );
		expect( model.settings ).toEqual(
			expect.objectContaining( {
				paragraph: { $$type: 'escaped-html', value: 'Most popular' },
			} )
		);
	} );

	it( 'shows a part with the given settings on top of its stash or template', () => {
		// Arrange.
		const paragraph = { $$type: 'escaped-html', value: 'Picked from the hidden row' };
		setPartEnabled( fixture.root.id, 'badge', false );

		// Act: restore the stash with an override.
		setPartEnabled( fixture.root.id, 'badge', true, { badge: { paragraph } } );

		// Assert.
		const [ { elements: fromStash } ] = jest.mocked( createElements ).mock.calls[ 0 ];

		expect( fromStash[ 0 ].model ).toEqual( expect.objectContaining( { id: 'badge-1', settings: { paragraph } } ) );

		// Act: no stash, so the override goes on the template default.
		setPartEnabled( fixture.root.id, 'badge', false );
		sessionStorage.clear();
		setPartEnabled( fixture.root.id, 'badge', true, { badge: { paragraph } } );

		// Assert.
		const [ { elements: fromTemplate } ] = jest.mocked( createElements ).mock.calls[ 1 ];

		expect( fromTemplate[ 0 ].model ).toEqual(
			expect.objectContaining( { settings: expect.objectContaining( { paragraph } ) } )
		);
	} );

	it( 'lays settings over a part nested in the shown part', () => {
		// Arrange.
		const svg = { $$type: 'string', value: 'picked' };
		setPartEnabled( fixture.root.id, 'header', false );
		sessionStorage.clear();

		// Act: `subtitle` sits inside `header`.
		setPartEnabled( fixture.root.id, 'header', true, { subtitle: { paragraph: svg } } );

		// Assert.
		const [ { elements } ] = jest.mocked( createElements ).mock.calls[ 0 ];
		const header = elements[ 0 ].model as unknown as V1ElementData;

		expect( header.part ).toBe( 'header' );
		expect( header.elements?.map( ( child ) => [ child.part, child.settings ] ) ).toEqual( [
			[ 'eyebrow', expect.objectContaining( { paragraph: { $$type: 'escaped-html', value: 'Plan' } } ) ],
			[ 'title', expect.objectContaining( { title: { $$type: 'escaped-html', value: 'Pro' } } ) ],
			[ 'subtitle', expect.objectContaining( { paragraph: svg } ) ],
		] );
	} );

	it( 'reads the settings a hidden part comes back with: its stash, else the template', () => {
		// Assert: the template, while the part was never hidden here.
		sessionStorage.clear();
		expect( getHiddenPartSettings( fixture.root.id, 'badge' ) ).toEqual( {
			paragraph: { $$type: 'escaped-html', value: 'Most popular' },
		} );
		expect( getHiddenPartSettings( fixture.root.id, 'header', 'subtitle' ) ).toEqual( {
			paragraph: { $$type: 'escaped-html', value: 'Best for teams' },
		} );
		expect( getHiddenPartSettings( fixture.root.id, 'header', 'badge' ) ).toBeNull();
		expect( getHiddenPartSettings( fixture.root.id, 'unknown_part' ) ).toBeNull();

		// Act.
		setPartEnabled( fixture.root.id, 'badge', false );

		// Assert: the stash.
		expect( getHiddenPartSettings( fixture.root.id, 'badge' ) ).toEqual( {
			paragraph: { $$type: 'escaped-html', value: 'Custom VIP badge' },
		} );
	} );

	it( 'writes settings to every live element of a shown part in the given scope', () => {
		// Arrange.
		const svg = { $$type: 'string', value: 'picked' };

		// Act: the root scope reaches both items' icons, the second item only its own, an unknown part nothing.
		updatePartSettings( fixture.root.id, 'feature_icon', { svg } );
		updatePartSettings( fixture.items[ 1 ].id, 'feature_icon', { svg } );
		updatePartSettings( fixture.root.id, 'unknown_part', { svg } );

		// Assert.
		expect( jest.mocked( updateElementSettings ).mock.calls ).toEqual( [
			// From the root scope.
			[ { id: 'feature-icon-0', props: { svg }, withHistory: false } ],
			[ { id: 'feature-icon-1', props: { svg }, withHistory: false } ],
			// From the second item's scope.
			[ { id: 'feature-icon-1', props: { svg }, withHistory: false } ],
		] );
	} );

	it( 'ignores toggle requests for non-removable parts and already-matching states', () => {
		// Act: title is not removable.
		setPartEnabled( fixture.root.id, 'title', false );
		// Act: badge is already enabled.
		setPartEnabled( fixture.root.id, 'badge', true );

		// Assert.
		expect( removeElements ).not.toHaveBeenCalled();
		expect( createElements ).not.toHaveBeenCalled();

		// Act: disable badge twice.
		setPartEnabled( fixture.root.id, 'badge', false );
		setPartEnabled( fixture.root.id, 'badge', false );

		// Assert: only one removeElements call.
		expect( removeElements ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'restores parts to their exact template positions regardless of toggle order', () => {
		// Act: remove badge (0), price (2), button (4) and restore in scrambled order: button, badge, price.
		setPartEnabled( fixture.root.id, 'badge', false );
		setPartEnabled( fixture.root.id, 'price', false );
		setPartEnabled( fixture.root.id, 'button', false );

		expect( fixture.root.children?.map( ( child ) => child.model.get( 'part' ) ) ).toEqual( [
			'header',
			'features',
		] );

		setPartEnabled( fixture.root.id, 'button', true );
		setPartEnabled( fixture.root.id, 'badge', true );
		setPartEnabled( fixture.root.id, 'price', true );

		// Assert.
		expect( fixture.root.children?.map( ( child ) => child.model.get( 'part' ) ) ).toEqual( [
			'badge',
			'header',
			'price',
			'features',
			'button',
		] );
	} );

	it( 'resolves template order inside nested parents, whether called with root id or direct parent id', () => {
		// Act: remove eyebrow and subtitle via root and direct parent, restore in reverse order.
		setPartEnabled( fixture.root.id, 'eyebrow', false );
		setPartEnabled( fixture.header.id, 'subtitle', false );

		expect( fixture.header.children?.map( ( child ) => child.model.get( 'part' ) ) ).toEqual( [ 'title' ] );
		expect( sessionStorage.getItem( 'elementor/editor-state/header-1/widget-parts/eyebrow' ) ).not.toBeNull();
		expect( sessionStorage.getItem( 'elementor/editor-state/header-1/widget-parts/subtitle' ) ).not.toBeNull();

		setPartEnabled( fixture.root.id, 'subtitle', true );
		setPartEnabled( fixture.header.id, 'eyebrow', true );

		// Assert.
		expect( fixture.header.children?.map( ( child ) => child.model.get( 'part' ) ) ).toEqual( [
			'eyebrow',
			'title',
			'subtitle',
		] );
	} );

	it( 'places removable siblings before and after all repeater items in a shared container', () => {
		// Act: remove header and footer around the 2 repeater items, then restore footer first and header second.
		setPartEnabled( fixture.root.id, 'features_header', false );
		setPartEnabled( fixture.root.id, 'features_footer', false );

		setPartEnabled( fixture.root.id, 'features_footer', true );
		setPartEnabled( fixture.root.id, 'features_header', true );

		// Assert.
		expect( fixture.features.children?.map( ( child ) => child.model.get( 'part' ) ) ).toEqual( [
			'features_header',
			'feature',
			'feature',
			'features_footer',
		] );
	} );

	it( 'toggles a list-level repeater part across every item in one history step with per-item stashes', () => {
		// Act: switch off feature_icon at root level.
		setPartEnabled( fixture.root.id, 'feature_icon', false );

		// Assert: single removeElements call with all item icon ids.
		expect( removeElements ).toHaveBeenCalledTimes( 1 );
		expect( removeElements ).toHaveBeenCalledWith(
			expect.objectContaining( {
				elementIds: [ 'feature-icon-0', 'feature-icon-1' ],
				origin: WIDGET_STRUCTURE_ORIGIN,
			} )
		);
		expect( isPartEnabled( fixture.root.id, 'feature_icon' ) ).toBe( false );
		expect( sessionStorage.getItem( 'elementor/editor-state/feature-0/widget-parts/feature_icon' ) ).not.toBeNull();
		expect( sessionStorage.getItem( 'elementor/editor-state/feature-1/widget-parts/feature_icon' ) ).not.toBeNull();

		// Act: switch back on at root level.
		setPartEnabled( fixture.root.id, 'feature_icon', true );

		// Assert: single createElements call restoring each item's own icon at index 0 before feature_text.
		expect( createElements ).toHaveBeenCalledTimes( 1 );
		const [ { elements, origin } ] = jest.mocked( createElements ).mock.calls[ 0 ];

		expect( origin ).toBe( WIDGET_STRUCTURE_ORIGIN );
		expect( elements ).toHaveLength( 2 );
		expect( elements[ 0 ] ).toEqual(
			expect.objectContaining( {
				container: fixture.items[ 0 ],
				options: { at: 0 },
				model: expect.objectContaining( {
					id: 'feature-icon-0',
					settings: { svg: { $$type: 'string', value: 'icon-0' } },
				} ),
			} )
		);
		expect( elements[ 1 ] ).toEqual(
			expect.objectContaining( {
				container: fixture.items[ 1 ],
				options: { at: 0 },
				model: expect.objectContaining( {
					id: 'feature-icon-1',
					settings: { svg: { $$type: 'string', value: 'icon-1' } },
				} ),
			} )
		);
		expect( fixture.items[ 0 ].children?.map( ( child ) => child.model.get( 'part' ) ) ).toEqual( [
			'feature_icon',
			'feature_text',
		] );
		expect( fixture.items[ 1 ].children?.map( ( child ) => child.model.get( 'part' ) ) ).toEqual( [
			'feature_icon',
			'feature_text',
		] );
	} );

	it( 'scopes repeater item toggle to a single item when given that item id', () => {
		// Act.
		setPartEnabled( fixture.items[ 0 ].id, 'feature_icon', false );

		// Assert.
		expect( removeElements ).toHaveBeenCalledWith(
			expect.objectContaining( {
				elementIds: [ 'feature-icon-0' ],
				origin: WIDGET_STRUCTURE_ORIGIN,
			} )
		);
		expect( isPartEnabled( fixture.items[ 0 ].id, 'feature_icon' ) ).toBe( false );
		expect( isPartEnabled( fixture.items[ 1 ].id, 'feature_icon' ) ).toBe( true );
		expect( isPartEnabled( fixture.root.id, 'feature_icon' ) ).toBe( true );
	} );

	it( 'keeps the stash intact across widget reload so a switched-off part restores with its original id', () => {
		// Arrange: switch off badge, then simulate full tree rebuild after reload (same root id, no badge in saved data).
		setPartEnabled( fixture.root.id, 'badge', false );
		fixture.elements.clear();

		const reloadedDoc = createMockElement( { model: { id: 'document', elType: 'document' } } );
		const reloadedRoot = createMockElement( {
			model: { id: 'root', elType: 'e-flexbox', part: 'root', widget: { id: PRICING_CARD_ID, version: 1 } },
			parent: reloadedDoc,
		} );
		const reloadedHeader = createMockElement( {
			model: { id: 'header-1', elType: 'e-flexbox', part: 'header', isLocked: true },
			parent: reloadedRoot,
		} );

		reloadedRoot.children?.push( reloadedHeader );
		fixture.elements.set( reloadedDoc.id, reloadedDoc );
		fixture.elements.set( reloadedRoot.id, reloadedRoot );
		fixture.elements.set( reloadedHeader.id, reloadedHeader );
		jest.mocked( createElements ).mockClear();

		// Act.
		setPartEnabled( reloadedRoot.id, 'badge', true );

		// Assert.
		const [ { elements } ] = jest.mocked( createElements ).mock.calls[ 0 ];

		expect( elements[ 0 ].model ).toEqual(
			expect.objectContaining( {
				id: 'badge-1',
				settings: { paragraph: { $$type: 'escaped-html', value: 'Custom VIP badge' } },
			} )
		);
		expect( elements[ 0 ].options?.at ).toBe( 0 );
	} );
} );
