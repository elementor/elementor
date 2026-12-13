import { useEffect } from 'react';
import { type PopupState } from '@elementor/ui';

/**
 * These popovers open without moving focus into them, so MUI never sees the Escape key.
 * Close the popover from the window instead, and consume the key so the editor's global Esc shortcut
 * doesn't also exit the panel (it would otherwise run after the popover is already gone).
 * @param popupState
 */
export function useCloseOnEscape( popupState: Pick< PopupState, 'close' | 'isOpen' > ) {
	const { close, isOpen } = popupState;

	useEffect( () => {
		if ( ! isOpen ) {
			return;
		}

		const onKeyUp = ( event: KeyboardEvent ) => {
			if ( event.key === 'Escape' ) {
				event.stopImmediatePropagation();
			}

			window.removeEventListener( 'keyup', onKeyUp, true );
		};

		const onKeyDown = ( event: KeyboardEvent ) => {
			if ( event.key !== 'Escape' || event.defaultPrevented ) {
				return;
			}

			event.stopImmediatePropagation();
			window.addEventListener( 'keyup', onKeyUp, true );
			close();
		};

		window.addEventListener( 'keydown', onKeyDown, true );

		return () => {
			window.removeEventListener( 'keydown', onKeyDown, true );
			window.removeEventListener( 'keyup', onKeyUp, true );
		};
	}, [ isOpen, close ] );
}
