import { createMockElement, dispatchCommandAfter } from 'test-utils';
import { type PropsSchema } from '@elementor/editor-props';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import { actAndFlushFrame } from '../../general/__tests__/act-and-flush-frame';
import {
	cleanupRepeaterFixture,
	REPEATER_DEFINITION,
	REPEATER_WIDGET_ID,
	type RepeaterFixture,
	setupRepeaterFixture,
} from '../../general/__tests__/repeater-fixture';
import { initInitialState } from '../init-initial-state';

const SELECTED = 'e--selected';
const SETTING = 'initial_feature';
const INITIAL_POSITION = 2;

const mockResolvers: ( ( elementId: string ) => string[] )[] = [];

jest.mock( '@elementor/editor-canvas', () => ( {
	registerElementRenderClassesResolver: ( resolver: ( elementId: string ) => string[] ) =>
		mockResolvers.push( resolver ),
} ) );

const number = ( value: number ) => ( { $$type: 'number', value } );

describe( 'initial states after the items change', () => {
	let fixture: RepeaterFixture;
	let canvas: Map< string, string[] >;
	let renderRoot: jest.Mock;

	const getItemIds = () =>
		( fixture.features.children ?? [] ).filter( ( { id } ) => id.startsWith( 'feature-' ) ).map( ( { id } ) => id );

	const renderItem = ( id: string ) => canvas.set( id, mockResolvers.at( -1 )?.( id ) ?? [] );

	const getSelectedOnCanvas = () => getItemIds().filter( ( id ) => canvas.get( id )?.includes( SELECTED ) );

	const setItems = ( ids: string[] ) => {
		const existing = new Map( ( fixture.features.children ?? [] ).map( ( child ) => [ child.id, child ] ) );
		const children = ids.map(
			( id ) =>
				existing.get( id ) ??
				createMockElement( { model: { id, elType: 'e-flexbox', part: 'feature' }, parent: fixture.features } )
		);
		const elements = new Map( [ fixture.root, fixture.features, ...children ].map( ( el ) => [ el.id, el ] ) );

		fixture.features.children = children as typeof fixture.features.children;
		fixture.features.model.set( 'elements', children.map( ( { model } ) => model ) as never );
		( window as unknown as { elementor: unknown } ).elementor = {
			getContainer: ( id: string ) => elements.get( id ),
		};
	};

	const preview = ( id: string ) => fixture.root.model.set( 'editor_settings', { preview_item_id: id } as never );

	const change = async ( command: string, ids: string[] ) => {
		const added = ids.filter( ( id ) => ! getItemIds().includes( id ) );

		await actAndFlushFrame( () => {
			setItems( ids );
			added.forEach( renderItem );
			dispatchCommandAfter( command );
		} );
	};

	beforeEach( () => {
		fixture = setupRepeaterFixture();
		canvas = new Map();

		setCompositeWidgetDefinitions( {
			[ REPEATER_WIDGET_ID ]: {
				...REPEATER_DEFINITION,
				settings: {
					schema: {
						[ SETTING ]: { kind: 'plain', key: 'number', default: number( INITIAL_POSITION ) },
					} as unknown as PropsSchema,
					controls: [],
				},
				initial_states: [ { part: 'feature', state: SELECTED, setting: SETTING } ],
			},
		} );

		renderRoot = jest.fn( () => getItemIds().forEach( renderItem ) );
		fixture.root.view = { render: renderRoot } as unknown as typeof fixture.root.view;

		initInitialState();
		setItems( [ 'feature-a', 'feature-b', 'feature-c' ] );
		getItemIds().forEach( renderItem );
	} );

	afterEach( () => {
		cleanupRepeaterFixture();
	} );

	it.each( [
		[ 'removing', 'document/elements/delete', [ 'a', 'c' ], 'c' ],
		[ 'reordering', 'document/elements/move', [ 'b', 'a', 'c' ], 'a' ],
		[ 'duplicating', 'document/elements/duplicate', [ 'a', 'a2', 'b', 'c' ], 'a2' ],
		[ 'adding', 'document/elements/create', [ 'new', 'a', 'b', 'c' ], 'a' ],
	] )( 'should show the item at the position after %s an item', async ( _case, command, ids, expected ) => {
		// Act.
		await change(
			command,
			ids.map( ( id ) => `feature-${ id }` )
		);

		// Assert.
		expect( getSelectedOnCanvas() ).toEqual( [ `feature-${ expected }` ] );
	} );

	it( 'should show only the restored item after undoing its removal', async () => {
		// Arrange.
		await change( 'document/elements/delete', [ 'feature-a', 'feature-c' ] );

		// Act.
		await change( 'document/history/undo', [ 'feature-a', 'feature-b', 'feature-c' ] );

		// Assert.
		expect( getSelectedOnCanvas() ).toEqual( [ 'feature-b' ] );
	} );

	it( 'should return to the setting when the previewed item is removed', async () => {
		// Arrange.
		preview( 'feature-c' );
		getItemIds().forEach( renderItem );

		// Act.
		await change( 'document/elements/delete', [ 'feature-a', 'feature-b' ] );

		// Assert.
		expect( getSelectedOnCanvas() ).toEqual( [ 'feature-b' ] );
	} );

	it( 'should not render when the same item stays selected', async () => {
		// Act.
		await change( 'document/elements/delete', [ 'feature-a', 'feature-b' ] );

		// Assert.
		expect( renderRoot ).not.toHaveBeenCalled();
	} );

	it( 'should ask for one render per change, also when the canvas does not render', async () => {
		// Arrange.
		renderRoot.mockImplementation( () => {} );

		// Act.
		await change( 'document/elements/delete', [ 'feature-a', 'feature-c' ] );
		await actAndFlushFrame( () => {
			window.dispatchEvent( new CustomEvent( 'elementor/editor/element-rendered' ) );
		} );

		// Assert.
		expect( renderRoot ).toHaveBeenCalledTimes( 1 );
	} );
} );
