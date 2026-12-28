import * as React from 'react';
import { createMockElementType, renderWithTheme } from 'test-utils';
import { selectElement, useSelectedElementSettings, type V1Element } from '@elementor/editor-elements';
import { fireEvent, screen } from '@testing-library/react';

import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
	WIDGET_DEFINITION,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import {
	cleanupRepeaterFixture,
	ITEM_TITLES,
	REPEATER_WIDGET_ID,
	type RepeaterFixture,
	setupRepeaterFixture,
} from '../../general/__tests__/repeater-fixture';
import { resetHeaderTransition } from '../use-header-transition';
import { WidgetHeader } from '../widget-header';

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	selectElement: jest.fn(),
	useSelectedElementSettings: jest.fn(),
} ) );

const PARAGRAPH_TITLE = 'Paragraph';

function mockSelection( element: V1Element ) {
	jest.mocked( useSelectedElementSettings ).mockReturnValue( {
		element: { id: element.id, type: 'e-paragraph' },
		elementType: createMockElementType( { key: 'e-paragraph', title: PARAGRAPH_TITLE } ),
		settings: {},
	} );
}

describe( 'WidgetHeader', () => {
	let fixture: ClosedStructureFixture;

	beforeEach( () => {
		fixture = setupClosedStructureFixture();
		jest.mocked( selectElement ).mockClear();
		resetHeaderTransition();
	} );

	afterEach( () => {
		cleanupClosedStructureFixture();
	} );

	it( 'should render only the widget title when the root is selected', () => {
		// Arrange.
		mockSelection( fixture.root );

		// Act.
		renderWithTheme( <WidgetHeader /> );

		// Assert.
		expect( screen.getByRole( 'heading', { name: WIDGET_DEFINITION.title } ) ).toBeInTheDocument();
		expect(
			screen.queryByRole( 'button', { name: `Select ${ WIDGET_DEFINITION.title }` } )
		).not.toBeInTheDocument();
	} );

	it.each( [
		[ 'locked', true, 'Unlock to edit child elements' ],
		[ 'unlocked', false, 'Lock to hide child elements' ],
	] )( 'should show the structure lock toggle of a %s widget', ( _, locked, label ) => {
		// Arrange.
		fixture.root.model.set( 'structure_locked', locked );
		mockSelection( fixture.root );

		// Act.
		renderWithTheme( <WidgetHeader /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: label } ) ).toBeInTheDocument();
	} );

	it( 'should show the toggle of the widget root when a part is selected', () => {
		// Arrange.
		fixture.root.model.set( 'structure_locked', true );
		mockSelection( fixture.label );

		// Act.
		renderWithTheme( <WidgetHeader /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Unlock to edit child elements' } ) ).toBeInTheDocument();
	} );

	it( 'should render the widget crumb and the child title when a part is selected', () => {
		// Arrange.
		mockSelection( fixture.label );

		// Act.
		renderWithTheme( <WidgetHeader /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: `Select ${ WIDGET_DEFINITION.title }` } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'heading', { name: PARAGRAPH_TITLE } ) ).toBeInTheDocument();
	} );

	it( 'should show the widget name above the part name when a part is selected', () => {
		// Arrange.
		mockSelection( fixture.label );

		// Act.
		const { container } = renderWithTheme( <WidgetHeader /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: `Select ${ WIDGET_DEFINITION.title }` } ) ).toHaveTextContent(
			WIDGET_DEFINITION.title
		);
		expect( container ).toHaveTextContent( `${ WIDGET_DEFINITION.title }${ PARAGRAPH_TITLE }` );
		expect( screen.queryByText( '›' ) ).not.toBeInTheDocument();
	} );

	it( 'should prefer the user title of the selected part', () => {
		// Arrange.
		const userTitle = 'Tab label';
		fixture.label.model.set( 'editor_settings', { title: userTitle } );
		mockSelection( fixture.label );

		// Act.
		renderWithTheme( <WidgetHeader /> );

		// Assert.
		expect( screen.getByRole( 'heading', { name: userTitle } ) ).toBeInTheDocument();
	} );

	it( 'should title a selected slot "Slot" instead of its element type', () => {
		// Arrange.
		mockSelection( fixture.slot );

		// Act.
		renderWithTheme( <WidgetHeader /> );

		// Assert.
		expect( screen.getByRole( 'heading', { name: 'Slot' } ) ).toBeInTheDocument();
	} );

	it( 'should select the widget root when the widget crumb is clicked', () => {
		// Arrange.
		mockSelection( fixture.label );
		renderWithTheme( <WidgetHeader /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: `Select ${ WIDGET_DEFINITION.title }` } ) );

		// Assert.
		expect( selectElement ).toHaveBeenCalledWith( fixture.root.id );
	} );
} );

describe( 'WidgetHeader of a repeated part', () => {
	let fixture: RepeaterFixture;

	beforeEach( () => {
		fixture = setupRepeaterFixture();
		resetHeaderTransition();
	} );

	afterEach( () => {
		cleanupRepeaterFixture();
	} );

	const switchOff = ( element: V1Element ) =>
		fixture.root.model.set( 'widget', {
			id: REPEATER_WIDGET_ID,
			version: 1,
			values: { apply_to_all_off: [ element.id ] },
		} );

	it( 'should not name the item while Apply to all is on', () => {
		// Arrange.
		mockSelection( fixture.texts[ 1 ] );

		// Act.
		renderWithTheme( <WidgetHeader /> );

		// Assert.
		expect( screen.getByRole( 'heading', { name: PARAGRAPH_TITLE } ) ).toBeInTheDocument();
	} );

	it.each( [
		[ 'its title', 0, `${ ITEM_TITLES[ 0 ] } - ${ PARAGRAPH_TITLE }` ],
		[ 'its position', 1, `Item 2 - ${ PARAGRAPH_TITLE }` ],
	] )( 'should name the item by %s when Apply to all is off', ( _, index, name ) => {
		// Arrange.
		switchOff( fixture.texts[ index ] );
		mockSelection( fixture.texts[ index ] );

		// Act.
		renderWithTheme( <WidgetHeader /> );

		// Assert.
		expect( screen.getByRole( 'heading', { name } ) ).toBeInTheDocument();
	} );

	it( 'should show only the item name when the item itself is selected', () => {
		// Arrange.
		switchOff( fixture.items[ 1 ] );
		mockSelection( fixture.items[ 1 ] );

		// Act.
		renderWithTheme( <WidgetHeader /> );

		// Assert.
		expect( screen.getByRole( 'heading', { name: 'Item 2' } ) ).toBeInTheDocument();
	} );
} );
