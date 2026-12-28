import * as React from 'react';
import { createMockElementType, renderWithTheme } from 'test-utils';
import { ElementProvider, type Removable } from '@elementor/editor-editing-panel';
import {
	type Control,
	createElements,
	getElementType,
	removeElements,
	updateElementEditorSettings,
} from '@elementor/editor-elements';
import { fireEvent, screen } from '@testing-library/react';

import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import {
	type CompositeWidgetFieldGroup,
	type CompositeWidgetGeneralSection,
	type CompositeWidgetRepeater,
} from '../../types';
import { editSlot } from '../edit-slot';
import { type SectionToggle } from '../general-fields';
import { addRepeaterItem, removeRepeaterItems } from '../repeater-actions';
import { WidgetRepeaterSection } from '../widget-repeater-section';
import {
	addSlotToItems,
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

jest.mock( '../edit-slot' );

jest.mock( '@elementor/editor-canvas', () => ( {
	...jest.requireActual( '@elementor/editor-canvas' ),
	highlightElement: jest.fn(),
} ) );

jest.mock( '@elementor/editor-editing-panel', () => {
	const actual = jest.requireActual( '@elementor/editor-editing-panel' );
	const { createElement, createContext, Fragment, useContext } = jest.requireActual( 'react' );
	const TargetsContext = createContext( null );

	return {
		...actual,
		SettingsFieldTargetsProvider: ( { elementIds, children }: { elementIds: string[]; children: unknown } ) =>
			createElement( TargetsContext.Provider, { value: elementIds }, children ),
		SettingsControl: ( { control, removable }: { control: Control; removable?: Removable | null } ) => {
			const { element } = actual.useElement();
			const targets = useContext( TargetsContext );

			return createElement(
				Fragment,
				null,
				createElement(
					'div',
					null,
					`${ control.value.label } -> ${ element.id }${ targets ? ` (${ targets.join( ', ' ) })` : '' }`
				),
				removable && createElement( actual.RemovableRow, { removable } )
			);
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

const FEATURES_TOGGLE_GROUP: CompositeWidgetFieldGroup = {
	label: 'Features list',
	removable: { part: 'features' },
	fields: [],
};

const FEATURES_TOGGLE_SECTION: CompositeWidgetGeneralSection = {
	section: 'Features list',
	fields: [ FEATURES_TOGGLE_GROUP ],
};

const FEATURES_TOGGLE: SectionToggle = { group: FEATURES_TOGGLE_GROUP, part: 'features' };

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
		sessionStorage.clear();
		jest.clearAllMocks();
	} );

	const renderSection = (
		repeater: CompositeWidgetRepeater = FEATURES_REPEATER,
		toggle: SectionToggle | null = null
	) =>
		renderWithTheme(
			<ElementProvider
				element={ { id: fixture.root.id, type: 'e-flexbox' } }
				elementType={ createMockElementType( { key: 'e-flexbox' } ) }
				settings={ {} }
			>
				<WidgetRepeaterSection rootId={ fixture.root.id } repeater={ repeater } toggle={ toggle } />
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

	it( 'should toggle the canvas preview of an item when the item part has an initial state', () => {
		// Arrange.
		const render = jest.fn();
		fixture.root.view = { render } as unknown as typeof fixture.root.view;
		setCompositeWidgetDefinitions( {
			[ REPEATER_WIDGET_ID ]: {
				...REPEATER_DEFINITION,
				initial_states: [ { part: 'feature', state: 'e--selected', setting: 'initial_feature' } ],
			},
		} );
		renderSection();

		// Act.
		fireEvent.click( screen.getAllByLabelText( 'Preview item' )[ 1 ] );

		// Assert.
		expect( updateElementEditorSettings ).toHaveBeenCalledWith( {
			elementId: fixture.root.id,
			settings: { preview_item_id: fixture.items[ 1 ].id },
			markAsModified: false,
		} );
		expect( render ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should not offer a preview for items without an initial state', () => {
		// Act.
		renderSection();

		// Assert.
		expect( screen.queryByLabelText( 'Preview item' ) ).not.toBeInTheDocument();
	} );

	it( "should edit the opened item's own slot", () => {
		// Arrange
		const slots = addSlotToItems( fixture );

		renderSection( {
			...FEATURES_REPEATER,
			item_fields: [ { label: 'Slot', target: { part: 'feature_slot' } } ],
		} );
		fireEvent.click( screen.getAllByLabelText( 'Open item' )[ 1 ] );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Edit slot', hidden: true } ) );

		// Assert
		expect( editSlot ).toHaveBeenCalledWith( slots[ 1 ].id );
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

	it( 'should keep the item actions when the container is the root part', () => {
		// Act
		renderSection( { ...FEATURES_REPEATER, container: 'root' } );

		// Assert
		expect( screen.getByRole( 'button', { name: 'Add item' } ) ).toBeEnabled();
		expect( screen.getAllByLabelText( 'Duplicate' ) ).toHaveLength( fixture.items.length );
		expect( screen.getAllByLabelText( 'Remove' ) ).toHaveLength( fixture.items.length );
	} );

	it( 'should disable add, duplicate, and remove when the removable repeater container is hidden', () => {
		// Arrange
		setCompositeWidgetDefinitions( {
			[ REPEATER_WIDGET_ID ]: {
				...REPEATER_DEFINITION,
				general: [ FEATURES_TOGGLE_SECTION, FEATURES_REPEATER ],
			},
		} );
		removeRepeaterContainer( fixture );

		// Act
		renderSection();

		// Assert
		expect( screen.getByRole( 'button', { name: 'Add item' } ) ).toBeDisabled();
		expect( screen.queryByLabelText( 'Duplicate' ) ).not.toBeInTheDocument();
		expect( screen.queryByLabelText( 'Remove' ) ).not.toBeInTheDocument();
	} );

	it( 'should keep add enabled when a missing repeater container is not removable', () => {
		// Arrange
		removeRepeaterContainer( fixture );

		// Act
		renderSection();

		// Assert
		expect( screen.getByRole( 'button', { name: 'Add item' } ) ).toBeEnabled();
	} );

	it( 'should put the list toggle in the section header and hide the list while its container is hidden', () => {
		// Arrange
		setCompositeWidgetDefinitions( {
			[ REPEATER_WIDGET_ID ]: {
				...REPEATER_DEFINITION,
				general: [ FEATURES_TOGGLE_SECTION, FEATURES_REPEATER ],
			},
		} );
		const { unmount } = renderSection( FEATURES_REPEATER, FEATURES_TOGGLE );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Hide features list' } ) );

		// Assert
		expect( screen.getByRole( 'button', { name: 'Add item' } ) ).toBeEnabled();
		expect( removeElements ).toHaveBeenCalledWith(
			expect.objectContaining( { elementIds: [ fixture.features.id ] } )
		);

		// Arrange
		unmount();
		removeRepeaterContainer( fixture );
		renderSection( FEATURES_REPEATER, FEATURES_TOGGLE );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Show features list' } ) );

		// Assert
		expect( screen.getByText( 'Features' ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Add item' } ) ).not.toBeInTheDocument();
		expect( createElements ).toHaveBeenCalledWith(
			expect.objectContaining( { elements: [ expect.objectContaining( { container: fixture.root } ) ] } )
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

	it( 'should render a button for a removable list field and hide its control when all items lack the part', () => {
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

		// Assert: the control keeps its label, with the hide button beside it.
		expect( screen.getByText( new RegExp( `^List icon -> ${ fixture.icons[ 0 ].id }` ) ) ).toBeInTheDocument();

		// Act: hide the list field.
		fireEvent.click( screen.getByRole( 'button', { name: 'Hide list icon' } ) );

		// Assert: removes feature_icon across every item in one call.
		expect( removeElements ).toHaveBeenCalledWith(
			expect.objectContaining( { elementIds: fixture.icons.map( ( { id } ) => id ) } )
		);

		unmount();

		// Arrange: remove feature_icon from every item.
		removePartFromItems( fixture, 'feature_icon' );

		// Act.
		renderSection( removableRepeater );

		// Assert: the label row and show button remain, and the control is hidden.
		expect( screen.getByText( 'List icon' ) ).toBeInTheDocument();
		expect( screen.queryByText( /^List icon ->/ ) ).not.toBeInTheDocument();

		// Act: show the list field again.
		fireEvent.click( screen.getByRole( 'button', { name: 'Show list icon' } ) );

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
