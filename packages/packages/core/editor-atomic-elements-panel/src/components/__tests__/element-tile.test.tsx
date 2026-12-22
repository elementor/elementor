import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { startTileDrag } from '../../utils/drag-element';
import { insertElement } from '../../utils/insert-element';
import { setDragPreview } from '../../utils/set-drag-preview';
import { DRAG_PREVIEW_CLASS, ElementTile, LOCK_CLASS, NEW_BADGE_CLASS } from '../element-tile';

jest.mock( '../../utils/insert-element', () => ( {
	canInsertElements: () => true,
	insertElement: jest.fn(),
} ) );

jest.mock( '../../utils/set-drag-preview', () => ( {
	setDragPreview: jest.fn(),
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
		expect( lock ).toHaveClass( 'eicon-lock-thin', LOCK_CLASS );
	} );

	it( 'should keep the lock badge distinct from a widget icon that is itself eicon-lock', () => {
		// Arrange & Act.
		render( <ElementTile tile={ { ...tile, icon: 'eicon-lock', promotionType: 'atomic-form' } } groupId="form" /> );

		// Assert.
		// eslint-disable-next-line testing-library/no-node-access
		const badges = document.querySelectorAll( `.${ LOCK_CLASS }` );
		// eslint-disable-next-line testing-library/no-node-access
		const widgetIcon = document.querySelector( '.eicon-lock' );

		expect( badges ).toHaveLength( 1 );
		expect( screen.getByRole( 'img', { name: 'Upgrade' } ) ).toHaveClass( LOCK_CLASS );
		expect( widgetIcon ).toBeInTheDocument();
		expect( widgetIcon ).not.toHaveClass( LOCK_CLASS );
		expect( widgetIcon ).not.toHaveAttribute( 'role', 'img' );
	} );

	it( 'should show the New badge only on tiles marked as new', () => {
		// Arrange & Act.
		const { rerender } = render( <ElementTile tile={ tile } groupId="form" /> );
		const withoutFlag = screen.queryByText( 'New' );
		rerender( <ElementTile tile={ { ...tile, isNew: false } } groupId="form" /> );
		const notNew = screen.queryByText( 'New' );
		rerender( <ElementTile tile={ { ...tile, isNew: true } } groupId="form" /> );
		const badge = screen.getByText( 'New' );

		// Assert.
		expect( withoutFlag ).not.toBeInTheDocument();
		expect( notNew ).not.toBeInTheDocument();
		expect( badge ).toHaveClass( NEW_BADGE_CLASS );
		expect( badge ).toHaveClass( 'e-widget-new-badge' );
	} );

	it( 'should not show the New badge on a locked tile', () => {
		// Arrange & Act.
		render( <ElementTile tile={ { ...tile, isNew: true, promotionType: 'atomic-form' } } groupId="form" /> );

		// Assert.
		expect( screen.queryByText( 'New' ) ).not.toBeInTheDocument();
		expect( screen.getByRole( 'img', { name: 'Upgrade' } ) ).toBeInTheDocument();
	} );

	it( 'should keep inserting the element when a tile with the New badge is clicked', () => {
		// Arrange.
		const newTile = { ...tile, isNew: true };
		render( <ElementTile tile={ newTile } groupId="form" /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button' ) );

		// Assert.
		expect( insertElement ).toHaveBeenCalledWith( newTile, expect.objectContaining( { add_method: 'click' } ) );
	} );

	it( 'should insert the element when a regular tile is clicked', () => {
		// Arrange.
		render( <ElementTile tile={ tile } groupId="form" /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button' ) );

		// Assert.
		expect( insertElement ).toHaveBeenCalledWith( tile, expect.objectContaining( { add_method: 'click' } ) );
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

	it( 'should set the rounded drag preview from the tile before starting the drag', () => {
		// Arrange.
		const calls: string[] = [];
		let previewSource: EventTarget | null = null;
		jest.mocked( setDragPreview ).mockImplementationOnce( ( event, previewClass ) => {
			previewSource = event.currentTarget;
			calls.push( `preview:${ previewClass }` );
		} );
		jest.mocked( startTileDrag ).mockImplementationOnce( () => {
			calls.push( 'drag' );
		} );
		render( <ElementTile tile={ tile } groupId="form" /> );
		const button = screen.getByRole( 'button' );

		// Act.
		fireEvent.dragStart( button );

		// Assert.
		expect( previewSource ).toBe( button );
		expect( calls ).toEqual( [ `preview:${ DRAG_PREVIEW_CLASS }`, 'drag' ] );
	} );

	it( 'should offer the favorite toggle only on favoritable tiles', () => {
		// Arrange & Act.
		const { rerender } = render( <ElementTile tile={ tile } groupId="basic" onToggleFavorite={ jest.fn() } /> );
		const hasToggle = !! screen.queryByRole( 'button', { name: 'Add to Favorites' } );
		rerender(
			<ElementTile tile={ { ...tile, favoritable: false } } groupId="basic" onToggleFavorite={ jest.fn() } />
		);
		const withoutToggle = screen.queryByRole( 'button', { name: 'Add to Favorites' } );

		// Assert.
		expect( hasToggle ).toBe( true );
		expect( withoutToggle ).not.toBeInTheDocument();
	} );
} );
