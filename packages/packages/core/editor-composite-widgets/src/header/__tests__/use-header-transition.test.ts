import { renderHook } from '@testing-library/react';

import { resetHeaderTransition, useHeaderTransition } from '../use-header-transition';

const WIDGET_ID = 'widget';
const OTHER_WIDGET_ID = 'other-widget';

function select( elementId: string, rootId: string ) {
	const { result, unmount } = renderHook( () => useHeaderTransition( elementId, rootId, elementId !== rootId ) );
	unmount();

	return result.current;
}

describe( 'useHeaderTransition', () => {
	beforeEach( () => {
		resetHeaderTransition();
	} );

	it( 'should animate to the part when a part of the selected widget is selected', () => {
		// Arrange.
		select( WIDGET_ID, WIDGET_ID );

		// Act & Assert.
		expect( select( 'part-a', WIDGET_ID ) ).toBe( 'to-part' );
	} );

	it( 'should animate to the part when a part is selected from outside the widget', () => {
		// Arrange.
		select( OTHER_WIDGET_ID, OTHER_WIDGET_ID );

		// Act & Assert.
		expect( select( 'part-a', WIDGET_ID ) ).toBe( 'to-part' );
	} );

	it( 'should not animate when moving between parts of the same widget', () => {
		// Arrange.
		select( 'part-a', WIDGET_ID );

		// Act & Assert.
		expect( select( 'part-b', WIDGET_ID ) ).toBeNull();
	} );

	it( 'should animate back to the widget when its own part was selected', () => {
		// Arrange.
		select( 'part-a', WIDGET_ID );

		// Act & Assert.
		expect( select( WIDGET_ID, WIDGET_ID ) ).toBe( 'to-widget' );
	} );

	it( 'should keep the previous selection when the header renders before the widget is resolved', () => {
		// Arrange.
		select( 'part-a', WIDGET_ID );
		select( '', '' );

		// Act & Assert.
		expect( select( WIDGET_ID, WIDGET_ID ) ).toBe( 'to-widget' );
	} );

	it( 'should not animate when a widget is selected after a part of another widget', () => {
		// Arrange.
		select( 'part-a', OTHER_WIDGET_ID );

		// Act & Assert.
		expect( select( WIDGET_ID, WIDGET_ID ) ).toBeNull();
	} );

	it( 'should keep the transition when the header re-renders for the same selection', () => {
		// Arrange.
		select( WIDGET_ID, WIDGET_ID );
		const { result, rerender } = renderHook( () => useHeaderTransition( 'part-a', WIDGET_ID, true ) );

		// Act.
		rerender();

		// Assert.
		expect( result.current ).toBe( 'to-part' );
	} );
} );
