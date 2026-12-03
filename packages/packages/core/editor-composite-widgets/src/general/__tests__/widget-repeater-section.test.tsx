import * as React from 'react';
import { createMockElementType, renderWithTheme } from 'test-utils';
import { ElementProvider } from '@elementor/editor-editing-panel';
import { type Control, getElementType, updateElementEditorSettings } from '@elementor/editor-elements';
import { fireEvent, screen } from '@testing-library/react';

import { type CompositeWidgetRepeater } from '../../types';
import { addRepeaterItem, removeRepeaterItems } from '../repeater-actions';
import { WidgetRepeaterSection } from '../widget-repeater-section';
import {
	cleanupRepeaterFixture,
	FEATURES_REPEATER,
	ITEM_TITLES,
	type RepeaterFixture,
	setupRepeaterFixture,
} from './repeater-fixture';

jest.mock( '@elementor/editor-editing-panel', () => {
	const actual = jest.requireActual( '@elementor/editor-editing-panel' );
	const { createElement, createContext, useContext } = jest.requireActual( 'react' );
	const TargetsContext = createContext( null );

	return {
		...actual,
		SettingsFieldTargetsProvider: ( { elementIds, children }: { elementIds: string[]; children: unknown } ) =>
			createElement( TargetsContext.Provider, { value: elementIds }, children ),
		SettingsControl: ( { control }: { control: Control } ) => {
			const { element } = actual.useElement();
			const targets = useContext( TargetsContext );

			return createElement(
				'div',
				null,
				`${ control.value.label } -> ${ element.id }${ targets ? ` (${ targets.join( ', ' ) })` : '' }`
			);
		},
	};
} );

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	getElementType: jest.fn(),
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
		fixture = setupRepeaterFixture();

		jest.mocked( getElementType ).mockImplementation( ( type ) =>
			createMockElementType( { key: type, controls: [ createControl( 'paragraph' ), createControl( 'svg' ) ] } )
		);
	} );

	afterEach( () => {
		cleanupRepeaterFixture();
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
} );
