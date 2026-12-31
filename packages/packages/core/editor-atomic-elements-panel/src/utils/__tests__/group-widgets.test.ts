import { buildCompositeWidgetId } from 'test-utils';
import { type RegisteredElementTile } from '@elementor/editor-elements-panel';

import { filterGroups } from '../filter-groups';
import { type WidgetsCache } from '../get-atomic-widgets';
import { groupWidgets, type PromotionTile } from '../group-widgets';

const widget = ( title: string, categories?: string[] ) => ( {
	title,
	atomic: true,
	controls: {},
	categories,
} );

const locked = ( widgetType: string, categories: string[] ): PromotionTile => ( {
	tile: { elType: 'widget', widgetType, title: widgetType, promotionType: 'pro' },
	categories,
} );

const GROUP_ORDER: Record< string, string[] > = {
	layout: [ 'e-div-block', 'e-flexbox', 'e-grid' ],
	basic: [ 'e-heading', 'e-paragraph', 'e-image', 'e-svg', 'e-button', 'e-divider' ],
	media: [ 'e-youtube', 'e-self-hosted-video', 'e-background-video', 'e-google-maps' ],
	interactive: [ 'e-tabs', 'e-accordion', 'e-list', 'e-menu', 'e-collection-loop', 'e-carousel' ],
	form: [ 'e-form' ],
};

const INVENTORY: [ string, string ][] = Object.entries( GROUP_ORDER ).flatMap( ( [ groupId, types ] ) =>
	types.map( ( type ): [ string, string ] => [ type, groupId ] )
);

const tileTypes = ( groups: ReturnType< typeof groupWidgets >, id: string ) =>
	groups.find( ( group ) => group.id === id )?.tiles.map( ( tile ) => tile.widgetType );

describe( 'groupWidgets', () => {
	it( 'should group registered widgets by the local map and hide empty groups', () => {
		// Arrange.
		const widgets = {
			'e-flexbox': widget( 'Flexbox' ),
			'e-heading': widget( 'Heading' ),
		} as unknown as WidgetsCache;

		// Act.
		const groups = groupWidgets( widgets );

		// Assert.
		expect( groups.map( ( { id } ) => id ) ).toEqual( [ 'layout', 'basic' ] );
	} );

	it( 'should title the basic group Content', () => {
		// Arrange.
		const widgets = { 'e-heading': widget( 'Heading' ) } as unknown as WidgetsCache;

		// Act.
		const groups = groupWidgets( widgets );

		// Assert.
		expect( groups.map( ( { id, title } ) => ( { id, title } ) ) ).toEqual( [ { id: 'basic', title: 'Content' } ] );
	} );

	it( 'should place widgets of the atomic-form category in the form group', () => {
		// Arrange.
		const widgets = {
			'e-form-input': widget( 'Input', [ 'atomic-form' ] ),
			'e-form-label': widget( 'Label', [ 'atomic-form' ] ),
		} as unknown as WidgetsCache;

		// Act.
		const groups = groupWidgets( widgets );

		// Assert.
		expect( groups ).toHaveLength( 1 );
		expect( groups[ 0 ].id ).toBe( 'form' );
		expect( groups[ 0 ].tiles ).toHaveLength( 2 );
	} );

	it( 'should place unmapped widgets once in the v4-elements group', () => {
		// Arrange.
		const widgets = {
			'e-custom': widget( 'Custom', [ 'v4-elements' ] ),
		} as unknown as WidgetsCache;

		// Act.
		const groups = groupWidgets( widgets );

		// Assert.
		expect( groups ).toHaveLength( 1 );
		expect( groups[ 0 ].id ).toBe( 'v4-elements' );
		expect( groups[ 0 ].tiles[ 0 ] ).toMatchObject( { widgetType: 'e-custom', elType: 'widget' } );
	} );

	it( 'should keep the preset settings of preset widgets on the tile', () => {
		// Arrange.
		const presetSettings = { tag: { $$type: 'string', value: 'h2' } };
		const widgets = {
			'e-heading': {
				...widget( 'Heading' ),
				custom: { isPreset: true, preset_settings: presetSettings },
			},
			'e-image': widget( 'Image' ),
		} as unknown as WidgetsCache;

		// Act.
		const [ group ] = groupWidgets( widgets );

		// Assert.
		expect( group.tiles[ 0 ].settings ).toEqual( presetSettings );
		expect( group.tiles[ 1 ].settings ).toBeUndefined();
	} );

	it.each( INVENTORY )( 'should place %s in the %s group', ( type, groupId ) => {
		// Arrange.
		const widgets = { [ type ]: widget( type ) } as unknown as WidgetsCache;

		// Act.
		const groups = groupWidgets( widgets );

		// Assert.
		expect( tileTypes( groups, groupId ) ).toEqual( [ type ] );
	} );

	it( 'should place form fields of the atomic-form category in the form group', () => {
		// Arrange.
		const widgets = {
			'e-form-input': widget( 'Input', [ 'atomic-form' ] ),
		} as unknown as WidgetsCache;

		// Act.
		const groups = groupWidgets( widgets );

		// Assert.
		expect( tileTypes( groups, 'form' ) ).toEqual( [ 'e-form-input' ] );
	} );

	it( 'should order tiles by the inventory regardless of cache order', () => {
		// Arrange.
		const widgets = Object.fromEntries(
			[ ...INVENTORY ].reverse().map( ( [ type ] ) => [ type, widget( type ) ] )
		) as unknown as WidgetsCache;

		// Act.
		const groups = groupWidgets( widgets );

		// Assert.
		Object.entries( GROUP_ORDER ).forEach( ( [ groupId, types ] ) => {
			expect( tileTypes( groups, groupId ) ).toEqual( types );
		} );
	} );

	it( 'should put locked loop and carousel tiles in their interactive slots', () => {
		// Arrange.
		const widgets = {
			'e-tabs': widget( 'Tabs' ),
			'e-list': widget( 'List' ),
		} as unknown as WidgetsCache;
		const lockedTiles = [
			locked( 'e-carousel', [ 'v4-elements' ] ),
			locked( 'e-collection-loop', [ 'v4-elements' ] ),
		];

		// Act.
		const groups = groupWidgets( widgets, lockedTiles );

		// Assert.
		expect( tileTypes( groups, 'interactive' ) ).toEqual( [
			'e-tabs',
			'e-list',
			'e-collection-loop',
			'e-carousel',
		] );
	} );

	it( 'should place locked form stubs in the form group, form first', () => {
		// Arrange.
		const lockedTiles = [ locked( 'e-form-input', [ 'atomic-form' ] ), locked( 'e-form', [ 'atomic-form' ] ) ];

		// Act.
		const groups = groupWidgets( {}, lockedTiles );

		// Assert.
		expect( tileTypes( groups, 'form' ) ).toEqual( [ 'e-form', 'e-form-input' ] );
	} );

	it( 'should keep one tile per widget type', () => {
		// Arrange.
		const lockedTiles = [
			locked( 'e-form-input', [ 'atomic-form' ] ),
			locked( 'e-form-input', [ 'atomic-form' ] ),
		];

		// Act.
		const groups = groupWidgets( {}, lockedTiles );

		// Assert.
		expect( tileTypes( groups, 'form' ) ).toHaveLength( 1 );
	} );

	it( 'should keep the real tile when a locked tile has the same widget type', () => {
		// Arrange.
		const widgets = { 'e-tabs': widget( 'Tabs' ) } as unknown as WidgetsCache;

		// Act.
		const groups = groupWidgets( widgets, [ locked( 'e-tabs', [ 'v4-elements' ] ) ] );

		// Assert.
		expect( groups[ 0 ].tiles ).toHaveLength( 1 );
		expect( groups[ 0 ].tiles[ 0 ].promotionType ).toBeUndefined();
	} );

	describe( 'New badge', () => {
		const withVersion = ( title: string, newUntilVersion?: string ) => ( {
			...widget( title ),
			new_until_version: newUntilVersion,
		} );

		afterEach( () => {
			delete ( window as { elementor?: unknown } ).elementor;
		} );

		it( 'should mark tiles whose new_until_version is not older than the Core version', () => {
			// Arrange.
			( window as unknown as { elementor: unknown } ).elementor = { config: { version: '4.5.1' } };
			const widgets = {
				'e-heading': withVersion( 'Heading', '4.5' ),
				'e-image': withVersion( 'Image', '4.4' ),
				'e-paragraph': withVersion( 'Paragraph', '' ),
				'e-button': widget( 'Button' ),
			} as unknown as WidgetsCache;

			// Act.
			const [ group ] = groupWidgets( widgets );

			// Assert.
			const isNew = Object.fromEntries( group.tiles.map( ( tile ) => [ tile.widgetType, tile.isNew ] ) );

			expect( isNew ).toEqual( {
				'e-heading': true,
				'e-paragraph': false,
				'e-image': false,
				'e-button': false,
			} );
		} );

		it( 'should not mark any tile when the Core version is unknown', () => {
			// Arrange.
			const widgets = { 'e-heading': withVersion( 'Heading', '4.5' ) } as unknown as WidgetsCache;

			// Act.
			const [ group ] = groupWidgets( widgets );

			// Assert.
			expect( group.tiles[ 0 ].isNew ).toBe( false );
		} );

		it( 'should not mark locked promotion tiles', () => {
			// Arrange.
			( window as unknown as { elementor: unknown } ).elementor = { config: { version: '4.5.0' } };

			// Act.
			const groups = groupWidgets( {}, [ locked( 'e-carousel', [ 'v4-elements' ] ) ] );

			// Assert.
			expect( groups[ 0 ].tiles[ 0 ].isNew ).toBeUndefined();
		} );
	} );

	it( 'should fall back to Atomic Elements for an unmapped atomic', () => {
		// Arrange.
		const widgets = {
			'acme-atom': widget( 'Atom', [ 'v4-elements' ] ),
			'acme-other': widget( 'Other', [ 'acme-category' ] ),
		} as unknown as WidgetsCache;

		// Act.
		const groups = groupWidgets( widgets );

		// Assert.
		expect( tileTypes( groups, 'v4-elements' ) ).toEqual( [ 'acme-atom', 'acme-other' ] );
	} );

	describe( 'registered tiles', () => {
		const registered = ( widgetType: string, groupId: string ): RegisteredElementTile => ( {
			elType: 'e-flexbox',
			widgetType,
			title: widgetType,
			groupId,
			custom: { compositeWidgetId: widgetType },
		} );

		it( 'should place registered tiles in their group, after the mapped widgets', () => {
			// Arrange.
			const widgets = { 'e-heading': widget( 'Heading' ) } as unknown as WidgetsCache;

			// Act.
			const groups = groupWidgets(
				widgets,
				[],
				[
					registered( buildCompositeWidgetId( 'icon-button' ), 'basic' ),
					registered( buildCompositeWidgetId( 'card', 'widgets', 'acme' ), 'basic' ),
				]
			);

			// Assert.
			expect( tileTypes( groups, 'basic' ) ).toEqual( [
				'e-heading',
				buildCompositeWidgetId( 'icon-button' ),
				buildCompositeWidgetId( 'card', 'widgets', 'acme' ),
			] );
		} );

		it( 'should keep the registered tile data as registered', () => {
			// Act.
			const groups = groupWidgets(
				{},
				[],
				[ { ...registered( buildCompositeWidgetId( 'icon-button' ), 'basic' ), favoritable: false } ]
			);

			// Assert.
			expect( groups[ 0 ].tiles[ 0 ] ).toEqual( {
				elType: 'e-flexbox',
				widgetType: buildCompositeWidgetId( 'icon-button' ),
				title: buildCompositeWidgetId( 'icon-button' ),
				custom: { compositeWidgetId: buildCompositeWidgetId( 'icon-button' ) },
				favoritable: false,
				isNew: false,
			} );
		} );

		it( 'should mark registered tiles as new by the same version rule as widgets', () => {
			// Arrange.
			( window as unknown as { elementor: unknown } ).elementor = { config: { version: '4.5.2' } };

			// Act.
			const groups = groupWidgets(
				{},
				[],
				[
					{ ...registered( buildCompositeWidgetId( 'card' ), 'basic' ), newUntilVersion: '4.5' },
					{ ...registered( buildCompositeWidgetId( 'icon-button' ), 'basic' ), newUntilVersion: '4.4' },
					registered( buildCompositeWidgetId( 'badge', 'widgets', 'acme' ), 'basic' ),
				]
			);
			delete ( window as { elementor?: unknown } ).elementor;

			// Assert.
			const isNew = Object.fromEntries( groups[ 0 ].tiles.map( ( tile ) => [ tile.widgetType, tile.isNew ] ) );

			expect( isNew ).toEqual( {
				[ buildCompositeWidgetId( 'card' ) ]: true,
				[ buildCompositeWidgetId( 'icon-button' ) ]: false,
				[ buildCompositeWidgetId( 'badge', 'widgets', 'acme' ) ]: false,
			} );
			expect( groups[ 0 ].tiles.some( ( tile ) => 'newUntilVersion' in tile ) ).toBe( false );
		} );

		it( 'should find registered tiles by their keywords', () => {
			// Arrange.
			const groups = groupWidgets(
				{},
				[],
				[
					{
						...registered( buildCompositeWidgetId( 'card', 'widgets', 'acme' ), 'basic' ),
						keywords: [ 'plan', 'price' ],
					},
					registered( buildCompositeWidgetId( 'icon-button' ), 'basic' ),
				]
			);

			// Act.
			const results = filterGroups( groups, 'plan' );

			// Assert.
			expect( tileTypes( results, 'basic' ) ).toEqual( [ buildCompositeWidgetId( 'card', 'widgets', 'acme' ) ] );
		} );

		it( 'should fall back to Atomic Elements for an unknown group', () => {
			// Act.
			const groups = groupWidgets(
				{},
				[],
				[ registered( buildCompositeWidgetId( 'card', 'widgets', 'acme' ), 'acme-group' ) ]
			);

			// Assert.
			expect( tileTypes( groups, 'v4-elements' ) ).toEqual( [
				buildCompositeWidgetId( 'card', 'widgets', 'acme' ),
			] );
		} );
	} );
} );
