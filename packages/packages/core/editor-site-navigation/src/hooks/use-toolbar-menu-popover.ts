import { type MouseEvent, useState } from 'react';
import { bindPopover, bindToggle, usePopupState } from '@elementor/ui';

import { useCloseOnEscape } from './use-close-on-escape';

// A click from Enter or Space has no pointer press, so its detail (the click count) is 0.
const KEYBOARD_CLICK_DETAIL = 0;

/**
 * Popup state for the toolbar's Sort and Filters menus.
 *
 * Opened with the mouse, focus stays on the toggle button, as before.
 * Opened with the keyboard (Enter or Space), focus moves into the menu so the arrow keys work,
 * and returns to the toggle button when the menu closes.
 */
export function useToolbarMenuPopover() {
	const popupState = usePopupState( {
		variant: 'popover',
		disableAutoFocus: true,
	} );
	const [ isOpenedWithKeyboard, setIsOpenedWithKeyboard ] = useState( false );

	useCloseOnEscape( popupState );

	const toggleProps = bindToggle( popupState );

	const onToggleClick = ( event: MouseEvent ) => {
		setIsOpenedWithKeyboard( ! popupState.isOpen && KEYBOARD_CLICK_DETAIL === event.detail );
		toggleProps.onClick( event );
	};

	return {
		popupState,
		isOpenedWithKeyboard,
		toggleProps: {
			...toggleProps,
			onClick: onToggleClick,
		},
		popoverProps: {
			...bindPopover( popupState ),
			disableAutoFocus: ! isOpenedWithKeyboard,
			disableEnforceFocus: ! isOpenedWithKeyboard,
			disableRestoreFocus: ! isOpenedWithKeyboard,
		},
	};
}
