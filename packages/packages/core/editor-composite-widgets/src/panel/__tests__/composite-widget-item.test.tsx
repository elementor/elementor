import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { fireEvent, screen } from '@testing-library/react';

import { CompositeWidgetItem } from '../composite-widget-item';
import { createDefinition } from './panel-definitions-fixture';

const DEFINITION = createDefinition( 'site/card', { title: 'Card' } );

describe( 'CompositeWidgetItem', () => {
	it( 'should render a disabled, non-draggable item by default', () => {
		// Arrange & Act.
		renderWithTheme( <CompositeWidgetItem definition={ DEFINITION } /> );

		// Assert.
		const item = screen.getByRole( 'button' );

		expect( screen.getByText( 'Card' ) ).toBeInTheDocument();
		expect( item ).toHaveAttribute( 'aria-disabled', 'true' );
		expect( item ).not.toHaveAttribute( 'draggable', 'true' );
	} );

	it( 'should forward the interaction handlers it is given', () => {
		// Arrange.
		const onClick = jest.fn();
		const onDragStart = jest.fn();
		const onDragEnd = jest.fn();

		renderWithTheme(
			<CompositeWidgetItem
				definition={ DEFINITION }
				disabled={ false }
				draggable
				onClick={ onClick }
				onDragStart={ onDragStart }
				onDragEnd={ onDragEnd }
				endSlot={ <span>actions</span> }
			/>
		);

		// Act.
		const item = screen.getByRole( 'button' );

		fireEvent.click( screen.getByText( 'Card' ) );
		fireEvent.dragStart( item );
		fireEvent.dragEnd( item );

		// Assert.
		expect( item ).toHaveAttribute( 'draggable', 'true' );
		expect( screen.getByText( 'actions' ) ).toBeInTheDocument();
		expect( onClick ).toHaveBeenCalledTimes( 1 );
		expect( onDragStart ).toHaveBeenCalledTimes( 1 );
		expect( onDragEnd ).toHaveBeenCalledTimes( 1 );
	} );
} );
