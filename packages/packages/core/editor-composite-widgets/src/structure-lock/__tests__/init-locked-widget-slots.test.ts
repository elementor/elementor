import { createMockElement, dispatchCommandAfter } from 'test-utils';
import { type V1Element } from '@elementor/editor-elements';

import { mirrorChildrenToModel } from '../../__tests__/mirror-children-to-model';
import {
	cleanupClosedStructureFixture,
	type ClosedStructureFixture,
	setupClosedStructureFixture,
} from '../../closed-structure/__tests__/closed-structure-fixture';
import { initLockedWidgetSlots, resolveLockedWidgetChildren } from '../init-locked-widget-slots';

const REFRESH_EVENT = 'elementor/navigator/refresh-children';
const ROW_RENDER_EVENT = 'elementor/navigator/element/render';
const ROW_DESTROY_EVENT = 'elementor/navigator/element/destroy';

function addNestedSlot( root: V1Element, id: string ): V1Element {
	const wrapper = mirrorChildrenToModel(
		createMockElement( { model: { id: `${ id }-wrapper`, elType: 'e-flexbox', part: 'body' }, parent: root } )
	);
	const slot = mirrorChildrenToModel(
		createMockElement( { model: { id, elType: 'e-flexbox', part: 'extra', slot: true }, parent: wrapper } )
	);

	wrapper.children?.push( slot );
	root.children?.push( wrapper );

	return slot;
}

describe( 'locked widget slots', () => {
	let fixture: ClosedStructureFixture;

	beforeEach( () => {
		fixture = setupClosedStructureFixture();
		fixture.root.model.set( 'structure_locked', true );
	} );

	afterEach( () => {
		cleanupClosedStructureFixture();
	} );

	describe( 'resolveLockedWidgetChildren', () => {
		it( 'lists the slots of a locked widget, nested ones included', () => {
			// Arrange.
			const nestedSlot = addNestedSlot( fixture.root, 'nested-slot' );

			// Act.
			const result = resolveLockedWidgetChildren( [], fixture.root.model );

			// Assert.
			expect( result ).toEqual( [ fixture.slot.model, nestedSlot.model ] );
		} );

		it( 'lists nothing for a locked widget without slots', () => {
			// Arrange.
			fixture.nestedRoot.model.set( 'structure_locked', true );

			// Act & Assert.
			expect( resolveLockedWidgetChildren( [], fixture.nestedRoot.model ) ).toEqual( [] );
		} );

		it( 'keeps the children of an unlocked widget', () => {
			// Arrange.
			const children = [ fixture.label.model ];
			fixture.root.model.set( 'structure_locked', false );

			// Act & Assert.
			expect( resolveLockedWidgetChildren( children, fixture.root.model ) ).toBe( children );
		} );

		it.each( [ 'page', 'unknownRoot' ] as const )( 'keeps the children of a locked %s', ( name ) => {
			// Arrange.
			const children = [ fixture.label.model ];
			fixture[ name ].model.set( 'structure_locked', true );

			// Act & Assert.
			expect( resolveLockedWidgetChildren( children, fixture[ name ].model ) ).toBe( children );
		} );
	} );

	describe( 'row refresh', () => {
		const item = document.createElement( 'div' );
		const onRefresh = jest.fn();

		const dispatchRow = ( event: string, element: V1Element ) => {
			window.dispatchEvent(
				new CustomEvent( event, { detail: { id: element.id, item, model: element.model } } )
			);
		};

		beforeEach( () => {
			// The shared test setup flushes the command listeners between tests.
			initLockedWidgetSlots();
			window.addEventListener( REFRESH_EVENT, onRefresh );
			dispatchRow( ROW_RENDER_EVENT, fixture.root );
		} );

		afterEach( () => {
			window.removeEventListener( REFRESH_EVENT, onRefresh );
			dispatchRow( ROW_DESTROY_EVENT, fixture.root );
			onRefresh.mockClear();
		} );

		it.each( [ 'document/elements/create', 'document/history/undo' ] )(
			'refreshes the widget row when %s changes its slots',
			( command ) => {
				// Arrange.
				addNestedSlot( fixture.root, 'nested-slot' );

				// Act.
				dispatchCommandAfter( command );

				// Assert.
				expect( onRefresh ).toHaveBeenCalledTimes( 1 );
				expect( onRefresh.mock.calls[ 0 ][ 0 ].detail ).toEqual( { elementId: fixture.root.id } );
			}
		);

		it( 'keeps the row when its slots did not change', () => {
			// Act.
			dispatchCommandAfter( 'document/elements/create' );

			// Assert.
			expect( onRefresh ).not.toHaveBeenCalled();
		} );

		it( 'keeps the row of an unlocked widget', () => {
			// Arrange.
			fixture.root.model.set( 'structure_locked', false );
			addNestedSlot( fixture.root, 'nested-slot' );

			// Act.
			dispatchCommandAfter( 'document/elements/create' );

			// Assert.
			expect( onRefresh ).not.toHaveBeenCalled();
		} );

		it( 'stops tracking a destroyed row', () => {
			// Arrange.
			dispatchRow( ROW_DESTROY_EVENT, fixture.root );
			addNestedSlot( fixture.root, 'nested-slot' );

			// Act.
			dispatchCommandAfter( 'document/elements/create' );

			// Assert.
			expect( onRefresh ).not.toHaveBeenCalled();
		} );
	} );
} );
