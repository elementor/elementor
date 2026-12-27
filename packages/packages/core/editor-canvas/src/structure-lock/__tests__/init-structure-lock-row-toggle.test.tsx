import { createMockElement } from 'test-utils';
import { act, screen } from '@testing-library/react';

import { initStructureLockRowToggle, mountRowToggle, unmountRowToggle } from '../init-structure-lock-row-toggle';
import { registerStructureLockUi } from '../ui-gate';

const WIDGET_ID = 'widget-root';
const UNLOCKED_WIDGET_ID = 'unlocked-widget-root';
const LOCKED_REGULAR_ID = 'locked-regular';
const UNLOCKED_REGULAR_ID = 'unlocked-regular';
const TOGGLE_LABEL = 'Unlock to edit child elements';
const LOCK_LABEL = 'Lock to hide child elements';
const models = {
	[ WIDGET_ID ]: createMockElement( { model: { id: WIDGET_ID, structure_locked: true, part: 'root' } } ).model,
	[ UNLOCKED_WIDGET_ID ]: createMockElement( { model: { id: UNLOCKED_WIDGET_ID, part: 'root' } } ).model,
	[ LOCKED_REGULAR_ID ]: createMockElement( { model: { id: LOCKED_REGULAR_ID, structure_locked: true } } ).model,
	[ UNLOCKED_REGULAR_ID ]: createMockElement( { model: { id: UNLOCKED_REGULAR_ID } } ).model,
};

function setDocumentModels() {
	( window as unknown as { $e: unknown } ).$e = {
		components: {
			get: () => ( {
				utils: { findModelById: ( id: string ) => models[ id as keyof typeof models ] ?? null },
			} ),
		},
	};
}

function createRow() {
	const item = document.createElement( 'div' );

	document.body.appendChild( item );

	return item;
}

function createNavigatorRow( id: string ) {
	const row = document.createElement( 'div' );
	const item = document.createElement( 'div' );

	row.className = 'elementor-navigator__element';
	row.dataset.id = id;
	item.className = 'elementor-navigator__item';
	row.appendChild( item );
	document.body.appendChild( row );

	return item;
}

describe( 'structure lock row toggle', () => {
	beforeAll( () => {
		registerStructureLockUi( {
			id: 'test',
			condition: ( element ) => 'root' === element.model.get( 'part' ),
		} );
	} );

	afterEach( () => {
		document.body.innerHTML = '';
		delete ( window as unknown as { $e?: unknown } ).$e;
	} );

	it( 'should mount the toggle into a row that opted in to the lock UI', async () => {
		// Arrange.
		const item = createRow();

		// Act.
		await act( async () => mountRowToggle( { id: WIDGET_ID, item, model: models[ WIDGET_ID ] } ) );

		// Assert.
		expect( screen.getByRole( 'button', { name: TOGGLE_LABEL } ) ).toHaveAttribute( 'data-locked', 'true' );

		await act( async () => unmountRowToggle( { id: WIDGET_ID, item } ) );
	} );

	it( 'should mount the toggle for an unlocked widget, so it can be locked again', async () => {
		// Arrange.
		const item = createRow();

		// Act.
		await act( async () =>
			mountRowToggle( { id: UNLOCKED_WIDGET_ID, item, model: models[ UNLOCKED_WIDGET_ID ] } )
		);

		// Assert.
		expect( screen.getByRole( 'button', { name: LOCK_LABEL } ) ).toHaveAttribute( 'data-locked', 'false' );

		await act( async () => unmountRowToggle( { id: UNLOCKED_WIDGET_ID, item } ) );
	} );

	it( 'should mount an enabled unlock button for a locked regular container', async () => {
		// Arrange.
		const item = createRow();

		// Act.
		await act( async () => mountRowToggle( { id: LOCKED_REGULAR_ID, item, model: models[ LOCKED_REGULAR_ID ] } ) );

		// Assert.
		expect( screen.getByRole( 'button', { name: TOGGLE_LABEL } ) ).toBeEnabled();

		await act( async () => unmountRowToggle( { id: LOCKED_REGULAR_ID, item } ) );
	} );

	it( 'should not mount anything for an unlocked regular container', async () => {
		// Arrange.
		const item = createRow();

		// Act.
		await act( async () =>
			mountRowToggle( { id: UNLOCKED_REGULAR_ID, item, model: models[ UNLOCKED_REGULAR_ID ] } )
		);

		// Assert.
		expect( screen.queryByRole( 'button' ) ).not.toBeInTheDocument();
	} );

	it( 'should keep a single mount node when the same row mounts again, and remove it on unmount', async () => {
		// Arrange.
		const item = createRow();
		const model = models[ WIDGET_ID ];

		await act( async () => mountRowToggle( { id: WIDGET_ID, item, model } ) );

		// Act.
		await act( async () => mountRowToggle( { id: WIDGET_ID, item, model } ) );

		// Assert.
		expect( screen.getAllByRole( 'button' ) ).toHaveLength( 1 );

		await act( async () => unmountRowToggle( { id: WIDGET_ID, item } ) );
		expect( item ).toBeEmptyDOMElement();
	} );

	it( 'should keep the toggle of a rebuilt row when the old row is destroyed', async () => {
		// Arrange.
		const oldItem = createRow();
		const newItem = createRow();
		const model = models[ WIDGET_ID ];

		await act( async () => mountRowToggle( { id: WIDGET_ID, item: oldItem, model } ) );
		await act( async () => mountRowToggle( { id: WIDGET_ID, item: newItem, model } ) );

		// Act.
		await act( async () => unmountRowToggle( { id: WIDGET_ID, item: oldItem } ) );

		// Assert.
		expect( screen.getByRole( 'button', { name: TOGGLE_LABEL } ) ).toBeInTheDocument();

		await act( async () => unmountRowToggle( { id: WIDGET_ID, item: newItem } ) );
	} );

	it( 'should mount rows that rendered before init, resolving their model from the document', async () => {
		// Arrange.
		setDocumentModels();

		const item = createNavigatorRow( WIDGET_ID );

		// Act.
		await act( async () => initStructureLockRowToggle() );

		// Assert.
		expect( screen.getByRole( 'button', { name: TOGGLE_LABEL } ) ).toBeInTheDocument();

		await act( async () => unmountRowToggle( { id: WIDGET_ID, item } ) );
	} );
} );
