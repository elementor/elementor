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

	it( 'consumes Escape so the global shortcut does not exit the panel too', () => {
		const globalShortcut = jest.fn();

		document.addEventListener( 'keydown', globalShortcut );

		renderHook( () => useCloseOnEscape( { isOpen: true, close: jest.fn() } ) );

		pressKey( 'Escape' );

		expect( globalShortcut ).not.toHaveBeenCalled();

		document.removeEventListener( 'keydown', globalShortcut );
	} );

	it( 'also swallows the matching keyup', () => {
		const globalKeyUp = jest.fn();

		document.addEventListener( 'keyup', globalKeyUp );

		renderHook( () => useCloseOnEscape( { isOpen: true, close: jest.fn() } ) );

		pressKey( 'Escape' );
		document.dispatchEvent( new KeyboardEvent( 'keyup', { key: 'Escape', bubbles: true } ) );

		expect( globalKeyUp ).not.toHaveBeenCalled();

		document.removeEventListener( 'keyup', globalKeyUp );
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
