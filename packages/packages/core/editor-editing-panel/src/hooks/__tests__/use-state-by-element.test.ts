import { act } from 'react';
import { getSessionStorageItem, setSessionStorageItem } from '@elementor/session';
import { renderHook } from '@testing-library/react';

import { useElement } from '../../contexts/element-context';
import { useStateByElement } from '../use-state-by-element';

jest.mock( '../../contexts/element-context' );

const mockElement = ( id: string ) =>
	jest.mocked( useElement ).mockReturnValue( { element: { id } } as unknown as ReturnType< typeof useElement > );

describe( 'useStateByElement', () => {
	beforeEach( () => {
		mockElement( 'test-element-id' );
	} );

	afterEach( () => {
		sessionStorage.clear();
		jest.clearAllMocks();
	} );

	it( 'should return the initial value when no session storage item is found', () => {
		// Act.
		const { result } = renderHook( () => useStateByElement( 'testKey', 'initial' ) );

		// Assert.
		expect( result.current[ 0 ] ).toStrictEqual( 'initial' );
	} );

	it( 'should return the stored value when it exists in session storage', () => {
		// Arrange.
		setSessionStorageItem( 'elementor/editor-state/test-element-id/testKey', 'storedValue' );

		// Act.
		const { result } = renderHook( () => useStateByElement( 'testKey', 'initial' ) );

		// Assert.
		expect( result.current[ 0 ] ).toStrictEqual( 'storedValue' );
	} );

	it( 'should update the session storage and state when the value changes', () => {
		// Arrange.
		const { result } = renderHook( () => useStateByElement( 'testKey', 'initial' ) );

		// Act.
		act( () => result.current[ 1 ]( 'value1' ) );
		const result1 = result.current[ 0 ];
		act( () => result.current[ 1 ]( 'value2' ) );

		// Assert.
		expect( result1 ).toStrictEqual( 'value1' );
		expect( result.current[ 0 ] ).toStrictEqual( 'value2' );
		expect( getSessionStorageItem( 'elementor/editor-state/test-element-id/testKey' ) ).toStrictEqual( 'value2' );
	} );

	it( 'should keep a stored false value', () => {
		// Arrange.
		setSessionStorageItem( 'elementor/editor-state/test-element-id/isOpen', false );

		// Act.
		const { result } = renderHook( () => useStateByElement( 'isOpen', true ) );

		// Assert.
		expect( result.current[ 0 ] ).toBe( false );
	} );

	it( 'should update when the state is written from outside the hook', () => {
		// Arrange.
		const { result } = renderHook( () => useStateByElement( 'tab', 'settings' ) );

		// Act.
		act( () => setSessionStorageItem( 'elementor/editor-state/test-element-id/tab', 'interactions' ) );

		// Assert.
		expect( result.current[ 0 ] ).toStrictEqual( 'interactions' );
	} );

	it( 'should read the state of the new element when the element changes', () => {
		// Arrange.
		setSessionStorageItem( 'elementor/editor-state/other-element-id/tab', 'style' );
		const { result, rerender } = renderHook( () => useStateByElement( 'tab', 'settings' ) );

		// Act.
		mockElement( 'other-element-id' );
		rerender();

		// Assert.
		expect( result.current[ 0 ] ).toStrictEqual( 'style' );
	} );
} );
