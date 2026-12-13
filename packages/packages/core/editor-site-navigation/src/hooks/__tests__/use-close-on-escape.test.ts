import { renderHook } from '@testing-library/react';

import { useCloseOnEscape } from '../use-close-on-escape';

const pressKey = ( key: string ) => document.dispatchEvent( new KeyboardEvent( 'keydown', { key, bubbles: true } ) );

describe( 'useCloseOnEscape', () => {
	it( 'closes an open popover on Escape even when focus is outside it', () => {
		const close = jest.fn();

		renderHook( () => useCloseOnEscape( { isOpen: true, close } ) );

		pressKey( 'Escape' );

		expect( close ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'ignores other keys', () => {
		const close = jest.fn();

		renderHook( () => useCloseOnEscape( { isOpen: true, close } ) );

		pressKey( 'Enter' );

		expect( close ).not.toHaveBeenCalled();
	} );

	it( 'does nothing while closed or after unmount', () => {
		const close = jest.fn();

		renderHook( () => useCloseOnEscape( { isOpen: false, close } ) );
		pressKey( 'Escape' );

		const { unmount } = renderHook( () => useCloseOnEscape( { isOpen: true, close } ) );
		unmount();
		pressKey( 'Escape' );

		expect( close ).not.toHaveBeenCalled();
	} );
} );
