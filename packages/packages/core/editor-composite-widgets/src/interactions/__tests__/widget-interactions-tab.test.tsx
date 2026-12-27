import * as React from 'react';
import { createMockElement, createMockElementType, dispatchCommandAfter, renderWithTheme } from 'test-utils';
import { ElementProvider } from '@elementor/editor-editing-panel';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
	WIDGET_DEFINITION,
	WIDGET_ID,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import {
	cleanupRepeaterFixture,
	ITEM_TITLES,
	REPEATER_DEFINITION,
	REPEATER_WIDGET_ID,
	type RepeaterFixture,
	setupRepeaterFixture,
} from '../../general/__tests__/repeater-fixture';
import { type CompositeWidgetInteractions } from '../../types';
import { WidgetInteractionsTab } from '../widget-interactions-tab';

jest.mock( '@elementor/editor-interactions', () => ( {
	InteractionsTab: ( {
		elementId,
		label,
		showEmptyState,
	}: {
		elementId: string;
		label?: string;
		showEmptyState?: boolean;
	} ) => <div data-show-empty={ String( showEmptyState ?? true ) }>{ `${ label ?? 'Root' } -> ${ elementId }` }</div>,
} ) );

const INTERACTIONS: CompositeWidgetInteractions = {
	sections: [
		{
			section: 'Content',
			fields: [
				{ label: 'Text', target: { part: 'label' } },
				{ label: 'Icon', target: { part: 'icon' } },
			],
		},
		{
			section: 'Missing only',
			fields: [ { label: 'Badge', target: { part: 'badge' } } ],
		},
		{
			section: 'Panel',
			fields: [ { label: 'Slot', target: { part: 'tab_content' } } ],
		},
	],
};

const renderTab = ( rootId: string ) =>
	renderWithTheme(
		<ElementProvider
			element={ { id: rootId, type: 'e-flexbox' } }
			elementType={ createMockElementType( { key: 'e-flexbox' } ) }
			settings={ {} }
		>
			<WidgetInteractionsTab />
		</ElementProvider>
	);

const getTabTexts = () => screen.getAllByText( / -> / ).map( ( node ) => node.textContent );

const openSection = ( title: string ) =>
	fireEvent.click( screen.getByRole( 'button', { name: `${ title } section` } ) );

const waitForNextFrame = () => new Promise( ( resolve ) => requestAnimationFrame( resolve ) );

describe( '<WidgetInteractionsTab />', () => {
	afterEach( () => {
		sessionStorage.clear();
	} );

	describe( 'static parts', () => {
		let fixture: ClosedStructureFixture;

		beforeEach( () => {
			fixture = setupClosedStructureFixture();

			setCompositeWidgetDefinitions( { [ WIDGET_ID ]: { ...WIDGET_DEFINITION, interactions: INTERACTIONS } } );
		} );

		afterEach( () => {
			cleanupClosedStructureFixture();
		} );

		it( "should render the root's interactions first, then each non-empty declared section in order", () => {
			// Act
			renderTab( fixture.root.id );
			openSection( 'Content' );
			openSection( 'Panel' );

			// Assert
			expect( getTabTexts() ).toEqual( [
				`Root -> ${ fixture.root.id }`,
				`Text -> ${ fixture.label.id }`,
				`Slot -> ${ fixture.slot.id }`,
			] );
			expect( screen.getByLabelText( 'Content section content' ) ).toBeInTheDocument();
			expect( screen.getByLabelText( 'Panel section content' ) ).toBeInTheDocument();
			expect( screen.queryByLabelText( 'Missing only section' ) ).not.toBeInTheDocument();
			expect( screen.getByText( `Root -> ${ fixture.root.id }` ) ).toHaveAttribute( 'data-show-empty', 'true' );
			expect( screen.getByText( `Text -> ${ fixture.label.id }` ) ).toHaveAttribute( 'data-show-empty', 'false' );
		} );

		it( "should not load a section's lists until it is opened", () => {
			// Act
			renderTab( fixture.root.id );

			// Assert
			expect( getTabTexts() ).toEqual( [ `Root -> ${ fixture.root.id }` ] );
		} );

		it( 'should hide a section once its last present part is deleted', async () => {
			// Arrange
			renderTab( fixture.root.id );
			const { children: rootChildren = [] } = fixture.root;

			// Act
			rootChildren.splice( rootChildren.indexOf( fixture.label ), 1 );
			act( () => dispatchCommandAfter( 'document/elements/delete', { container: fixture.label } ) );

			// Assert
			await waitFor( () => expect( screen.queryByLabelText( 'Content section' ) ).not.toBeInTheDocument() );
		} );

		it( 'should bring a part back when its removal is undone', async () => {
			// Arrange
			renderTab( fixture.root.id );
			const { children: rootChildren = [] } = fixture.root;
			const labelIndex = rootChildren.indexOf( fixture.label );
			rootChildren.splice( labelIndex, 1 );
			act( () => dispatchCommandAfter( 'document/elements/delete', { container: fixture.label } ) );
			await waitFor( () => expect( screen.queryByLabelText( 'Content section' ) ).not.toBeInTheDocument() );

			// Act
			rootChildren.splice( labelIndex, 0, fixture.label );
			act( () => dispatchCommandAfter( 'document/history/undo', {} ) );

			// Assert
			expect( await screen.findByLabelText( 'Content section' ) ).toBeInTheDocument();
		} );

		it( "should render only the root's interactions for a definition without interactions", () => {
			// Arrange
			setCompositeWidgetDefinitions( { [ WIDGET_ID ]: WIDGET_DEFINITION } );

			// Act
			renderTab( fixture.root.id );

			// Assert
			expect( getTabTexts() ).toEqual( [ `Root -> ${ fixture.root.id }` ] );
		} );
	} );

	describe( 'repeater parts', () => {
		let fixture: RepeaterFixture;

		beforeEach( () => {
			fixture = setupRepeaterFixture();

			setCompositeWidgetDefinitions( {
				[ REPEATER_WIDGET_ID ]: {
					...REPEATER_DEFINITION,
					interactions: {
						sections: [
							{
								section: 'Features',
								fields: [ { label: 'Feature text', target: { part: 'feature_text' } } ],
							},
						],
					},
				},
			} );
		} );

		afterEach( () => {
			cleanupRepeaterFixture();
		} );

		it( 'should render one list per repeater item inside its section, labelled by layer name', () => {
			// Act
			renderTab( fixture.root.id );
			openSection( 'Features' );

			// Assert
			const featuresSection = screen.getByLabelText( 'Features section content' );

			expect( getTabTexts() ).toEqual( [
				`Root -> ${ fixture.root.id }`,
				`${ ITEM_TITLES[ 0 ] } -> ${ fixture.texts[ 0 ].id }`,
				`Item 2 -> ${ fixture.texts[ 1 ].id }`,
			] );
			expect(
				within( featuresSection ).getByText( `${ ITEM_TITLES[ 0 ] } -> ${ fixture.texts[ 0 ].id }` )
			).toBeInTheDocument();
			expect( within( featuresSection ).getByText( `Item 2 -> ${ fixture.texts[ 1 ].id }` ) ).toBeInTheDocument();
			expect( within( featuresSection ).queryByText( 'Feature text' ) ).not.toBeInTheDocument();
		} );

		it( "should head each repeated part's lists with its field label when a section has several fields", () => {
			// Arrange
			setCompositeWidgetDefinitions( {
				[ REPEATER_WIDGET_ID ]: {
					...REPEATER_DEFINITION,
					interactions: {
						sections: [
							{
								section: 'Features',
								fields: [
									{ label: 'Feature text', target: { part: 'feature_text' } },
									{ label: 'Feature icon', target: { part: 'feature_icon' } },
								],
							},
						],
					},
				},
			} );

			// Act
			renderTab( fixture.root.id );
			openSection( 'Features' );

			// Assert
			const headingsAndLists = within( screen.getByLabelText( 'Features section content' ) )
				.getAllByText( / -> |^Feature (text|icon)$/ )
				.map( ( node ) => node.textContent );

			expect( headingsAndLists ).toEqual( [
				'Feature text',
				`${ ITEM_TITLES[ 0 ] } -> ${ fixture.texts[ 0 ].id }`,
				`Item 2 -> ${ fixture.texts[ 1 ].id }`,
				'Feature icon',
				`${ ITEM_TITLES[ 0 ] } -> ${ fixture.icons[ 0 ].id }`,
				`Item 2 -> ${ fixture.icons[ 1 ].id }`,
			] );
		} );

		it( 'should list a newly added repeater item only once its inner part has rendered', async () => {
			// Arrange
			renderTab( fixture.root.id );
			openSection( 'Features' );
			const newText = createMockElement( {
				model: { id: 'feature-text-2', widgetType: 'e-paragraph', part: 'feature_text' },
			} );
			const newItem = createMockElement( {
				model: {
					id: 'feature-2',
					elType: 'e-flexbox',
					part: 'feature',
					editor_settings: { title: 'Reliable' },
					elements: [ newText.model ] as never,
				},
				parent: fixture.features,
			} );
			const { children: featureChildren = [] } = fixture.features;
			const elementorWindow = window as unknown as {
				elementor: { getContainer: ( id: string ) => unknown };
			};
			const originalGetContainer = elementorWindow.elementor.getContainer;

			featureChildren.push( newItem );
			fixture.features.model.set( 'elements', featureChildren.map( ( { model } ) => model ) as never );
			elementorWindow.elementor.getContainer = jest.fn( ( id: string ) =>
				id === newItem.id ? newItem : originalGetContainer( id )
			);

			// Act
			act( () => dispatchCommandAfter( 'document/elements/create', { container: newItem } ) );
			await act( () => waitForNextFrame() );
			const textsBeforeRender = getTabTexts();

			newText.parent = newItem;
			Object.assign( newItem, { children: [ newText ] } );
			act( () => {
				window.dispatchEvent( new CustomEvent( 'elementor/editor/element-rendered' ) );
			} );

			// Assert
			expect( textsBeforeRender ).not.toContain( 'Reliable -> feature-text-2' );
			await waitFor( () =>
				expect( getTabTexts() ).toEqual( [
					`Root -> ${ fixture.root.id }`,
					`${ ITEM_TITLES[ 0 ] } -> ${ fixture.texts[ 0 ].id }`,
					`Item 2 -> ${ fixture.texts[ 1 ].id }`,
					`Reliable -> feature-text-2`,
				] )
			);
		} );
	} );
} );
