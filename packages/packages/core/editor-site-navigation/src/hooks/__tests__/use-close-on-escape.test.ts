import { useState } from 'react';
import { act, renderHook } from '@testing-library/react';

import { useCloseOnEscape } from '../use-close-on-escape';

const pressKey = ( key: string ) => document.dispatchEvent( new KeyboardEvent( 'keydown', { key, bubbles: true } ) );

describe( 'useCloseOnEscape', () => {
	afterEach( () => {
		// Flush any keyup listener a test left behind, since it is registered outside the hook's lifecycle.
		document.dispatchEvent( new KeyboardEvent( 'keyup', { key: 'Escape', bubbles: true } ) );
	} );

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

		// Drive the hook from real state, as the component does: closing re-renders and runs the effect cleanup
		// before the key is released.
		renderHook( () => {
			const [ isOpen, setIsOpen ] = useState( true );

			useCloseOnEscape( { isOpen, close: () => setIsOpen( false ) } );
		} );

		act( () => {
			pressKey( 'Escape' );
		} );

		document.dispatchEvent( new KeyboardEvent( 'keyup', { key: 'Escape', bubbles: true } ) );

		expect( globalKeyUp ).not.toHaveBeenCalled();

		document.removeEventListener( 'keyup', globalKeyUp );
	} );

	it( 'does not swallow a later Escape keyup once another key has been released first', () => {
		const globalKeyUp = jest.fn();

		document.addEventListener( 'keyup', globalKeyUp );

		renderHook( () => useCloseOnEscape( { isOpen: true, close: jest.fn() } ) );

		pressKey( 'Escape' );
		document.dispatchEvent( new KeyboardEvent( 'keyup', { key: 'a', bubbles: true } ) );
		document.dispatchEvent( new KeyboardEvent( 'keyup', { key: 'Escape', bubbles: true } ) );

		expect( globalKeyUp ).toHaveBeenCalledTimes( 2 );

		document.removeEventListener( 'keyup', globalKeyUp );
	} );

	it( 'registers a single keyup listener when Escape auto-repeats', () => {
		const globalKeyUp = jest.fn();

		document.addEventListener( 'keyup', globalKeyUp );

		renderHook( () => useCloseOnEscape( { isOpen: true, close: jest.fn() } ) );

		pressKey( 'Escape' );
		pressKey( 'Escape' );
		pressKey( 'Escape' );

		// One keyup is swallowed and removes the listener; the next Escape keyup must reach the page.
		document.dispatchEvent( new KeyboardEvent( 'keyup', { key: 'Escape', bubbles: true } ) );
		document.dispatchEvent( new KeyboardEvent( 'keyup', { key: 'Escape', bubbles: true } ) );

		expect( globalKeyUp ).toHaveBeenCalledTimes( 1 );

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
