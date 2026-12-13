import { useEffect } from 'react';
import { type PopupState } from '@elementor/ui';

// Closing the popover re-renders and runs the effect cleanup before the key is released, so the keyup listener
// must live outside the effect and remove itself once the Escape keyup has been consumed.
function swallowNextEscapeKeyUp() {
	const onKeyUp = ( event: KeyboardEvent ) => {
		if ( event.key !== 'Escape' ) {
			return;
		}

		event.stopImmediatePropagation();
		window.removeEventListener( 'keyup', onKeyUp, true );
	};

	window.addEventListener( 'keyup', onKeyUp, true );
}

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

		const onKeyDown = ( event: KeyboardEvent ) => {
			if ( event.key !== 'Escape' || event.defaultPrevented ) {
				return;
			}

			event.stopImmediatePropagation();
			swallowNextEscapeKeyUp();
			close();
		};

		window.addEventListener( 'keydown', onKeyDown, true );

		return () => {
			window.removeEventListener( 'keydown', onKeyDown, true );
		};
	}, [ isOpen, close ] );
}
