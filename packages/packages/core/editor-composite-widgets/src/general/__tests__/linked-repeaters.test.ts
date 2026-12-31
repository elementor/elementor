import { buildCompositeWidgetId, createMockElement } from 'test-utils';
import {
	createElements,
	duplicateElements,
	moveElements,
	removeElements,
	type V1Element,
	type V1ElementData,
	type V1ElementModelProps,
} from '@elementor/editor-elements';
import { __deleteStore as deleteStore } from '@elementor/store';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import { getInitialStateClasses } from '../../initial-state/get-initial-state-classes';
import { type CompositeWidgetDefinition, type CompositeWidgetRepeater } from '../../types';
import { matchLinkedItemCounts } from '../match-linked-item-counts';
import { addRepeaterItem, duplicateRepeaterItems, moveRepeaterItem, removeRepeaterItems } from '../repeater-actions';

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	createElements: jest.fn(),
	duplicateElements: jest.fn(),
	removeElements: jest.fn(),
	moveElements: jest.fn(),
	getElementLabel: jest.fn( () => 'Tabs' ),
} ) );

const WIDGET_ID = buildCompositeWidgetId( 'linked-tabs' );
const SELECTED = 'e--selected';

const TABS: CompositeWidgetRepeater = {
	repeater: 'tabs',
	label: 'Tabs',
	item: 'tab',
	container: 'tab_list',
	item_fields: [],
	prototype: { elType: 'e-flexbox', part: 'tab' },
};

const PANELS: CompositeWidgetRepeater = {
	repeater: 'panels',
	label: 'Panels',
	item: 'panel',
	container: 'panel_area',
	item_fields: [],
	prototype: { elType: 'e-flexbox', part: 'panel' },
	follows: 'tabs',
};

const DEFINITION: CompositeWidgetDefinition = {
	id: WIDGET_ID,
	version: 1,
	source: 'code',
	stage: 'published',
	title: 'Tabs',
	template: { elType: 'e-flexbox', part: 'root' },
	general: [ TABS, PANELS ],
	initial_states: [
		{ part: 'tab', state: SELECTED, setting: 'initial' },
		{ part: 'panel', state: SELECTED, setting: 'initial' },
	],
};

describe( 'linked repeaters', () => {
	let root: V1Element;

	const setup = ( tabCount: number, panelCount: number ) => {
		const elements = new Map< string, V1Element >();

		const add = ( model: Partial< V1ElementModelProps > & { id: string }, parent?: V1Element ) => {
			const element = createMockElement( { model: { elType: 'e-flexbox', ...model }, parent } );

			elements.set( model.id, element );
			parent?.children?.push( element );

			return element;
		};

		root = add( { id: 'root', part: 'root', widget: { id: WIDGET_ID, version: 1 } }, add( { id: 'document' } ) );

		const tabList = add( { id: 'tab_list', part: 'tab_list' }, root );
		const panelArea = add( { id: 'panel_area', part: 'panel_area' }, root );

		Array.from( { length: tabCount }, ( _, index ) => add( { id: `tab-${ index }`, part: 'tab' }, tabList ) );
		Array.from( { length: panelCount }, ( _, index ) =>
			add( { id: `panel-${ index }`, part: 'panel' }, panelArea )
		);

		elements.forEach( ( element ) => {
			element.model.set( 'elements', ( element.children ?? [] ).map( ( { model } ) => model ) as never );
		} );

		setCompositeWidgetDefinitions( { [ WIDGET_ID ]: DEFINITION } );

		( window as unknown as { elementor: unknown } ).elementor = {
			getContainer: ( id: string ) => elements.get( id ),
		};
	};

	const args = { rootId: 'root', repeater: TABS, followers: [ PANELS ] };

	const getCreated = () =>
		jest.mocked( createElements ).mock.calls[ 0 ][ 0 ].elements.map( ( { container, model, options } ) => ( {
			container: container.id,
			part: ( model as V1ElementData ).part,
			at: options?.at,
		} ) );

	afterEach( () => {
		deleteStore();
		delete ( window as unknown as { elementor?: unknown } ).elementor;
		jest.clearAllMocks();
	} );

	it( 'should add an item to both lists in one step', () => {
		// Arrange.
		setup( 2, 2 );

		// Act.
		addRepeaterItem( args );

		// Assert.
		expect( createElements ).toHaveBeenCalledTimes( 1 );
		expect( getCreated() ).toEqual( [
			{ container: 'tab_list', part: 'tab', at: 2 },
			{ container: 'panel_area', part: 'panel', at: 2 },
		] );
	} );

	it.each( [
		[ 'fill a shorter follower up to the new item', 1, [ 'tab', 'panel', 'panel' ] ],
		[ 'keep a longer follower as it is', 3, [ 'tab' ] ],
	] )( 'should %s', ( _case, panelCount, expectedParts ) => {
		// Arrange.
		setup( 2, panelCount );

		// Act.
		addRepeaterItem( args );

		// Assert.
		expect( getCreated().map( ( { part } ) => part ) ).toEqual( expectedParts );
	} );

	it( 'should duplicate and remove the paired items, and skip an item without a pair', () => {
		// Arrange.
		setup( 3, 2 );

		// Act.
		duplicateRepeaterItems( { ...args, itemIds: [ 'tab-1' ] } );
		removeRepeaterItems( { ...args, itemIds: [ 'tab-0', 'tab-2' ] } );

		// Assert.
		expect( duplicateElements ).toHaveBeenCalledWith(
			expect.objectContaining( { elementIds: [ 'tab-1', 'panel-1' ] } )
		);
		expect( removeElements ).toHaveBeenCalledWith(
			expect.objectContaining( { elementIds: [ 'tab-0', 'panel-0', 'tab-2' ] } )
		);
	} );

	it( 'should move the paired item to the same position', () => {
		// Arrange.
		setup( 3, 3 );

		// Act.
		moveRepeaterItem( { ...args, from: 2, to: 0 } );

		// Assert.
		const [ { moves } ] = jest.mocked( moveElements ).mock.calls[ 0 ];

		expect( moves.map( ( { element, options } ) => [ element.id, options?.at ] ) ).toEqual( [
			[ 'tab-2', 0 ],
			[ 'panel-2', 0 ],
		] );
	} );

	it( 'should preview the paired item together with the previewed one', () => {
		// Arrange.
		setup( 2, 2 );
		root.model.set( 'editor_settings', { preview_item_id: 'tab-1' } as never );

		// Act & Assert.
		expect( getInitialStateClasses( 'panel-1' ) ).toEqual( [ SELECTED ] );
		expect( getInitialStateClasses( 'panel-0' ) ).toEqual( [] );
	} );

	it.each( [
		[ 1, [ 'stored-0' ] ],
		[ 3, [ 'stored-0', 'stored-1', expect.any( String ) ] ],
	] )( "should show a hidden follower again with its leader's %i items", ( tabCount, expectedIds ) => {
		// Arrange.
		setup( tabCount, 0 );
		const panelArea = {
			id: 'stored',
			elType: 'e-flexbox',
			part: 'panel_area',
			elements: [ 0, 1 ].map( ( index ) => ( { id: `stored-${ index }`, elType: 'e-flexbox', part: 'panel' } ) ),
		} as V1ElementData;

		// Act.
		const matched = matchLinkedItemCounts( root, DEFINITION, panelArea );

		// Assert.
		expect( matched.elements?.map( ( { id } ) => id ) ).toEqual( expectedIds );
	} );
} );
