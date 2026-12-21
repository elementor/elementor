import * as React from 'react';
import { createMockElementType, renderWithTheme } from 'test-utils';
import { ElementProvider } from '@elementor/editor-editing-panel';
import {
	type Control,
	createElements,
	getElementType,
	removeElements,
	updateElementEditorSettings,
} from '@elementor/editor-elements';
import { fireEvent, screen } from '@testing-library/react';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import { type CompositeWidgetRepeater } from '../../types';
import { addRepeaterItem, removeRepeaterItems } from '../repeater-actions';
import { WidgetRepeaterSection } from '../widget-repeater-section';
import {
	cleanupRepeaterFixture,
	FEATURES_REPEATER,
	ITEM_TITLES,
	removePartFromItems,
	removeRepeaterContainer,
	REPEATER_DEFINITION,
	REPEATER_WIDGET_ID,
	type RepeaterFixture,
	setupRepeaterFixture,
} from './repeater-fixture';
import {
	setupRemovablePartControlHeaderForTests,
	teardownRemovablePartControlHeaderForTests,
} from './setup-removable-part-control-header';

jest.mock( '@elementor/editor-editing-panel', () => {
	const actual = jest.requireActual( '@elementor/editor-editing-panel' );
	const { createElement, createContext, useContext } = jest.requireActual( 'react' );
	const TargetsContext = createContext( null );
	const { MockSettingsControlWithHeader: MockControl } = jest.requireActual( './mock-settings-control-with-header' );

	return {
		...actual,
		SettingsFieldTargetsProvider: ( { elementIds, children }: { elementIds: string[]; children: unknown } ) =>
			createElement( TargetsContext.Provider, { value: elementIds }, children ),
		SettingsControl: ( { control }: { control: Control } ) => {
			const { element } = actual.useElement();
			const targets = useContext( TargetsContext );

			return createElement( MockControl, {
				control,
				useElement: actual.useElement,
				targetsSuffix: targets ? ` (${ targets.join( ', ' ) })` : '',
			} );
		},
	};
} );

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	createElements: jest.fn(),
	getElementLabel: jest.fn( () => 'Features list' ),
	getElementType: jest.fn(),
	removeElements: jest.fn(),
	updateElementEditorSettings: jest.fn(),
} ) );

jest.mock( '../repeater-actions', () => ( {
	addRepeaterItem: jest.fn(),
	duplicateRepeaterItems: jest.fn(),
	removeRepeaterItems: jest.fn(),
	moveRepeaterItem: jest.fn(),
} ) );

const createControl = ( bind: string ): Control => ( {
	type: 'control',
	value: { bind, label: bind, type: 'text', props: {} },
} );

describe( '<WidgetRepeaterSection />', () => {
	let fixture: RepeaterFixture;

	beforeEach( () => {
		setupRemovablePartControlHeaderForTests();
		fixture = setupRepeaterFixture();

		jest.mocked( getElementType ).mockImplementation( ( type ) =>
			createMockElementType( { key: type, controls: [ createControl( 'paragraph' ), createControl( 'svg' ) ] } )
		);
	} );

	afterEach( () => {
		teardownRemovablePartControlHeaderForTests();
		cleanupRepeaterFixture();
		sessionStorage.clear();
		jest.clearAllMocks();
	} );

	const renderSection = ( repeater: CompositeWidgetRepeater = FEATURES_REPEATER ) =>
		renderWithTheme(
			<ElementProvider
				element={ { id: fixture.root.id, type: 'e-flexbox' } }
				elementType={ createMockElementType( { key: 'e-flexbox' } ) }
				settings={ {} }
			>
				<WidgetRepeaterSection rootId={ fixture.root.id } repeater={ repeater } />
			</ElementProvider>
		);

	it( 'should label each item with its layer name, or its position when it has none', () => {
		// Act
		renderSection();

		// Assert
		expect( screen.getByText( ITEM_TITLES[ 0 ] as string ) ).toBeInTheDocument();
		expect( screen.getByText( 'Item 2' ) ).toBeInTheDocument();
	} );

	it( "should rename the opened item's layer from its Name field", () => {
		// Arrange
		renderSection();
		fireEvent.click( screen.getAllByLabelText( 'Open item' )[ 1 ] );

		// Act
		fireEvent.change( screen.getByDisplayValue( '' ), { target: { value: 'Secure' } } );

		// Assert
		expect( updateElementEditorSettings ).toHaveBeenCalledWith( {
			elementId: fixture.items[ 1 ].id,
			settings: { title: 'Secure' },
		} );
	} );

	it( "should render a list field on the first item's part, writing to every item", () => {
		// Act
		renderSection();

		// Assert
		const iconIds = fixture.icons.map( ( { id } ) => id ).join( ', ' );

		expect( screen.getByText( `List icon -> ${ fixture.icons[ 0 ].id } (${ iconIds })` ) ).toBeInTheDocument();
	} );

	it( "should render the item fields on the opened item's parts", () => {
		// Arrange
		renderSection();

		// Act
		fireEvent.click( screen.getAllByLabelText( 'Open item' )[ 1 ] );

		// Assert
		expect( screen.getByText( `Text -> ${ fixture.texts[ 1 ].id }` ) ).toBeInTheDocument();
	} );

	it( 'should add an item through the repeater actions', () => {
		// Arrange
		renderSection();

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Add item' } ) );

		// Assert
		expect( addRepeaterItem ).toHaveBeenCalledWith(
			expect.objectContaining( { rootId: fixture.root.id, repeater: FEATURES_REPEATER } )
		);
	} );

	it( 'should disable add, duplicate, and remove when the repeater container part is missing', () => {
		// Arrange
		removeRepeaterContainer( fixture );

		// Act
		renderSection();

		// Assert
		expect( screen.getByRole( 'button', { name: 'Add item' } ) ).toBeDisabled();
		expect( screen.queryByLabelText( 'Duplicate' ) ).not.toBeInTheDocument();
		expect( screen.queryByLabelText( 'Remove' ) ).not.toBeInTheDocument();
	} );

	it( 'should hide remove at the minimum and disable add and duplicate at the maximum', () => {
		// Act
		renderSection( { ...FEATURES_REPEATER, min: 2, max: 2 } );

		// Assert
		expect( screen.getAllByLabelText( 'Open item' ) ).toHaveLength( fixture.items.length );
		expect( screen.queryByLabelText( 'Remove' ) ).not.toBeInTheDocument();
		expect( screen.queryByLabelText( 'Duplicate' ) ).not.toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Add item' } ) ).toBeDisabled();
	} );

	it( 'should remove an item through the repeater actions', () => {
		// Arrange
		renderSection();

		// Act
		fireEvent.click( screen.getAllByLabelText( 'Remove' )[ 0 ] );

		// Assert
		expect( removeRepeaterItems ).toHaveBeenCalledWith(
			expect.objectContaining( { itemIds: [ fixture.items[ 0 ].id ] } )
		);
	} );

	it( 'should render a switch for a removable list field and hide its control when all items lack the part', () => {
		// Arrange
		const removableRepeater: CompositeWidgetRepeater = {
			...FEATURES_REPEATER,
			list_fields: [ { label: 'List icon', target: { part: 'feature_icon', prop: 'svg' }, removable: true } ],
		};

		setCompositeWidgetDefinitions( {
			[ REPEATER_WIDGET_ID ]: { ...REPEATER_DEFINITION, general: [ removableRepeater ] },
		} );

		// Act: initially present on items.
		const { unmount } = renderSection( removableRepeater );

		// Assert: switch checked, single field label, and control visible.
		expect( screen.getByRole( 'checkbox', { name: 'List icon' } ) ).toBeChecked();
		expect( screen.getAllByText( 'List icon' ) ).toHaveLength( 1 );
		expect( screen.getByText( new RegExp( `^List icon -> ${ fixture.icons[ 0 ].id }` ) ) ).toBeInTheDocument();

		// Act: toggle list field off.
		fireEvent.click( screen.getByRole( 'checkbox', { name: 'List icon' } ) );

		// Assert: removes feature_icon across every item in one call.
		expect( removeElements ).toHaveBeenCalledWith(
			expect.objectContaining( { elementIds: fixture.icons.map( ( { id } ) => id ) } )
		);

		unmount();

		// Arrange: remove feature_icon from every item.
		removePartFromItems( fixture, 'feature_icon' );

		// Act.
		renderSection( removableRepeater );

		// Assert: switch remains visible (unchecked) and control is hidden.
		expect( screen.getByRole( 'checkbox', { name: 'List icon' } ) ).not.toBeChecked();
		expect( screen.queryByText( /^List icon ->/ ) ).not.toBeInTheDocument();

		// Act: toggle list field back on.
		fireEvent.click( screen.getByRole( 'checkbox', { name: 'List icon' } ) );

		// Assert: creates feature_icon across every item in one call.
		expect( createElements ).toHaveBeenCalledWith(
			expect.objectContaining( {
				elements: [
					expect.objectContaining( { container: fixture.items[ 0 ], options: { at: 0 } } ),
					expect.objectContaining( { container: fixture.items[ 1 ], options: { at: 0 } } ),
				],
			} )
		);
	} );
} );
