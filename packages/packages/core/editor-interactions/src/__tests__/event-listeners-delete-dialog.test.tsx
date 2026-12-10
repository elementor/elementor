import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { EventListenersDeleteDialog } from '../components/event-listeners-delete-dialog';

describe( 'EventListenersDeleteDialog', () => {
	it( 'lists the listened events and confirms or cancels', () => {
		// Arrange
		const onConfirm = jest.fn();
		const onClose = jest.fn();
		render(
			<EventListenersDeleteDialog events={ [ 'ready', 'open' ] } onClose={ onClose } onConfirm={ onConfirm } />
		);

		// Act
		fireEvent.click( screen.getByText( 'Delete' ) );
		fireEvent.click( screen.getByText( 'Not now' ) );

		// Assert
		expect( screen.getByText( /ready, open/ ) ).toBeInTheDocument();
		expect( onConfirm ).toHaveBeenCalledTimes( 1 );
		expect( onClose ).toHaveBeenCalledTimes( 1 );
	} );
} );
