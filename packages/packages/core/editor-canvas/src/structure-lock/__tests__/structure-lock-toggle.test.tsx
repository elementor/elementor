import * as React from 'react';
import { createMockElement, renderWithTheme } from 'test-utils';
import { updateElementStructureLocked } from '@elementor/editor-elements';
import { trackEvent } from '@elementor/events';
import { fireEvent, screen } from '@testing-library/react';

import { StructureLockToggle } from '../structure-lock-toggle';

jest.mock( '@elementor/editor-elements', () => ( {
	...jest.requireActual( '@elementor/editor-elements' ),
	updateElementStructureLocked: jest.fn(),
} ) );

jest.mock( '@elementor/events', () => ( { trackEvent: jest.fn() } ) );

const ELEMENT_ID = 'widget-root';
const UNLOCK_LABEL = 'Unlock to edit widget elements';
const LOCK_LABEL = 'Lock to hide widget elements';

function setContainer( locked: boolean ) {
	const container = createMockElement( { model: { id: ELEMENT_ID, structure_locked: locked } } );

	( window as unknown as { elementor: unknown } ).elementor = {
		getContainer: ( id: string ) => ( id === ELEMENT_ID ? container : null ),
	};
}

describe( 'StructureLockToggle', () => {
	afterEach( () => {
		delete ( window as unknown as { elementor?: unknown } ).elementor;
		jest.clearAllMocks();
	} );

	it( 'should unlock a locked element and track the source', () => {
		// Arrange.
		setContainer( true );
		renderWithTheme( <StructureLockToggle elementId={ ELEMENT_ID } source="header" /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: UNLOCK_LABEL } ) );

		// Assert.
		expect( updateElementStructureLocked ).toHaveBeenCalledWith( { elementId: ELEMENT_ID, locked: false } );
		expect( trackEvent ).toHaveBeenCalledWith( {
			eventName: 'widget_unlocked',
			widget_id: ELEMENT_ID,
			location: 'header',
		} );
	} );

	it( 'should lock an unlocked element', () => {
		// Arrange.
		setContainer( false );
		renderWithTheme( <StructureLockToggle elementId={ ELEMENT_ID } source="structure" /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: LOCK_LABEL } ) );

		// Assert.
		expect( updateElementStructureLocked ).toHaveBeenCalledWith( { elementId: ELEMENT_ID, locked: true } );
		expect( trackEvent ).toHaveBeenCalledWith( expect.objectContaining( { eventName: 'widget_locked' } ) );
	} );

	it( 'should read the lock from the given model when the element has no container yet', () => {
		// Arrange.
		const { model } = createMockElement( { model: { id: ELEMENT_ID, structure_locked: true } } );

		// Act.
		renderWithTheme( <StructureLockToggle elementId={ ELEMENT_ID } source="structure" model={ model } /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: UNLOCK_LABEL } ) ).toHaveAttribute( 'data-locked', 'true' );
	} );
} );
