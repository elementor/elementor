import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { startTileDrag } from '../../utils/drag-element';
import { insertElement } from '../../utils/insert-element';
import { ElementTile, LOCK_CLASS } from '../element-tile';

jest.mock( '../../utils/insert-element', () => ( {
	canInsertElements: () => true,
	insertElement: jest.fn(),
} ) );

jest.mock( '../../utils/drag-element', () => ( {
	endTileDrag: jest.fn(),
	isDraggableTile: ( { promotionType }: { promotionType?: string } ) => ! promotionType,
	startTileDrag: jest.fn(),
} ) );

const tile = { elType: 'widget', widgetType: 'e-form', title: 'Form' };

describe( 'ElementTile', () => {
	it( 'should open the promotion with the tile title when a locked tile is clicked', () => {
		// Arrange.
		const listener = jest.fn();
		document.addEventListener( 'atomic-form-promotion:open', listener );
		render( <ElementTile tile={ { ...tile, promotionType: 'atomic-form' } } groupId="form" /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button' ) );

		// Assert.
		expect( listener ).toHaveBeenCalledTimes( 1 );
		expect( listener.mock.calls[ 0 ][ 0 ].detail.title ).toBe( 'Form' );
		document.removeEventListener( 'atomic-form-promotion:open', listener );
	} );

	it( 'should open the promotion when Enter is pressed on a focused locked tile', async () => {
		// Arrange.
		const listener = jest.fn();
		document.addEventListener( 'atomic-form-promotion:open', listener );
		render( <ElementTile tile={ { ...tile, promotionType: 'atomic-form' } } groupId="form" /> );
		screen.getByRole( 'button' ).focus();

		// Act.
		await userEvent.keyboard( '{Enter}' );

		// Assert.
		expect( listener ).toHaveBeenCalledTimes( 1 );
		document.removeEventListener( 'atomic-form-promotion:open', listener );
	} );

	it( 'should not open a promotion when a regular tile is clicked', () => {
		// Arrange.
		const listener = jest.fn();
		document.addEventListener( 'atomic-form-promotion:open', listener );
		render( <ElementTile tile={ tile } groupId="form" /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button' ) );

		// Assert.
		expect( listener ).not.toHaveBeenCalled();
		document.removeEventListener( 'atomic-form-promotion:open', listener );
	} );

	it( 'should show the eicon lock only on locked tiles', () => {
		// Arrange & Act.
		const { rerender } = render( <ElementTile tile={ tile } groupId="form" /> );
		const withoutLock = screen.queryByRole( 'img', { name: 'Upgrade' } );
		rerender( <ElementTile tile={ { ...tile, promotionType: 'atomic-form' } } groupId="form" /> );
		const lock = screen.getByRole( 'img', { name: 'Upgrade' } );

		// Assert.
		expect( withoutLock ).not.toBeInTheDocument();
		expect( lock.tagName ).toBe( 'I' );
		expect( lock ).toHaveClass( 'eicon-lock', LOCK_CLASS );
	} );

	it( 'should not mark a widget icon that is itself eicon-lock as the lock badge', () => {
		// Arrange & Act.
		render( <ElementTile tile={ { ...tile, icon: 'eicon-lock' } } groupId="form" /> );

		// Assert.
		expect( screen.queryByRole( 'img', { name: 'Upgrade' } ) ).not.toBeInTheDocument();
		// eslint-disable-next-line testing-library/no-node-access
		expect( document.querySelector( `.${ LOCK_CLASS }` ) ).toBeNull();
	} );

	it( 'should insert the element when a regular tile is clicked', () => {
		// Arrange.
		render( <ElementTile tile={ tile } groupId="form" /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button' ) );

		// Assert.
		expect( insertElement ).toHaveBeenCalledWith( tile );
	} );

	it( 'should start the drag only for regular tiles', () => {
		// Arrange.
		const { rerender } = render( <ElementTile tile={ tile } groupId="form" /> );
		const regular = screen.getByRole( 'button' );

		// Act.
		fireEvent.dragStart( regular );
		rerender( <ElementTile tile={ { ...tile, promotionType: 'atomic-form' } } groupId="form" /> );

		// Assert.
		expect( startTileDrag ).toHaveBeenCalledTimes( 1 );
		expect( screen.getByRole( 'button' ) ).toHaveAttribute( 'draggable', 'false' );
	} );
} );
