import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { fireEvent, screen } from '@testing-library/react';

import { ComponentModal } from '../component-modal';
import { useCanvasDocument } from '../edit-mode-infra';

jest.mock( '../edit-mode-infra', () => {
	const actual = jest.requireActual( '../edit-mode-infra' );

	return {
		...actual,
		useCanvasDocument: jest.fn(),
		SpotlightBackdrop: ( { onExit, ariaLabel }: { onExit: () => void; ariaLabel: string } ) => (
			<button type="button" onClick={ onExit } aria-label={ ariaLabel } />
		),
	};
} );

describe( '<ComponentModal />', () => {
	let mockOnClose: jest.Mock;

	beforeEach( () => {
		jest.mocked( useCanvasDocument ).mockReturnValue( document );
		mockOnClose = jest.fn();
	} );

	afterEach( () => {
		jest.clearAllMocks();
	} );

	it( 'should not render when canvas document is not available', () => {
		// Arrange.
		jest.mocked( useCanvasDocument ).mockReturnValue( null );
		renderWithTheme( <div aria-label="mock-widget"></div> );

		// Act.
		const mockElement = screen.getByLabelText( 'mock-widget' );
		renderWithTheme( <ComponentModal topLevelElementDom={ mockElement } onClose={ mockOnClose } /> );

		// Assert.
		expect( screen.queryByRole( 'button' ) ).not.toBeInTheDocument();
	} );

	it( 'should trigger onClose when clicking on the backdrop', () => {
		// Arrange.
		renderWithTheme( <div aria-label="mock-widget"></div> );
		const mockElement = screen.getByLabelText( 'mock-widget' );

		// Act.
		renderWithTheme( <ComponentModal topLevelElementDom={ mockElement } onClose={ mockOnClose } /> );

		fireEvent.click( screen.getByRole( 'button' ) );

		// Assert.
		expect( mockOnClose ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should trigger onClose when pressing the Esc key', () => {
		// Arrange.
		renderWithTheme( <div aria-label="mock-widget"></div> );
		const mockElement = screen.getByLabelText( 'mock-widget' );

		// Act.
		renderWithTheme( <ComponentModal topLevelElementDom={ mockElement } onClose={ mockOnClose } /> );

		fireEvent.keyDown( mockElement.ownerDocument.body, { key: 'Escape' } );

		// Assert.
		expect( mockOnClose ).toHaveBeenCalledTimes( 1 );
	} );
} );
