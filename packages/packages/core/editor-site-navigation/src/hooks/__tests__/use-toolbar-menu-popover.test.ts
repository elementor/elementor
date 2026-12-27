import { type MouseEvent } from 'react';
import { act, renderHook } from '@testing-library/react';

import { useToolbarMenuPopover } from '../use-toolbar-menu-popover';

const clickToggle = ( result: { current: ReturnType< typeof useToolbarMenuPopover > }, detail: number ) => {
	act( () => {
		result.current.toggleProps.onClick( {
			currentTarget: document.body,
			detail,
		} as unknown as MouseEvent );
	} );
};

describe( 'useToolbarMenuPopover', () => {
	it( 'moves focus into the menu when opened with the keyboard', () => {
		const { result } = renderHook( () => useToolbarMenuPopover() );

		clickToggle( result, 0 );

		expect( result.current.popupState.isOpen ).toBe( true );
		expect( result.current.isOpenedWithKeyboard ).toBe( true );
		expect( result.current.popoverProps ).toMatchObject( {
			disableAutoFocus: false,
			disableEnforceFocus: false,
			disableRestoreFocus: false,
		} );
	} );

	it( 'keeps focus on the toggle button when opened with the mouse', () => {
		const { result } = renderHook( () => useToolbarMenuPopover() );

		clickToggle( result, 1 );

		expect( result.current.popupState.isOpen ).toBe( true );
		expect( result.current.isOpenedWithKeyboard ).toBe( false );
		expect( result.current.popoverProps ).toMatchObject( {
			disableAutoFocus: true,
			disableEnforceFocus: true,
			disableRestoreFocus: true,
		} );
	} );

	it( 'uses the mouse behavior for a mouse open after a keyboard open', () => {
		const { result } = renderHook( () => useToolbarMenuPopover() );

		clickToggle( result, 0 );
		clickToggle( result, 0 );
		clickToggle( result, 1 );

		expect( result.current.popupState.isOpen ).toBe( true );
		expect( result.current.isOpenedWithKeyboard ).toBe( false );
	} );
} );
