import { useEffect } from 'react';
import { type PopupState } from '@elementor/ui';

// Closing the popover re-renders and runs the effect cleanup before the key is released, so the keyup listener
// must live outside the effect. It removes itself on the next keyup of any key, so it can't linger when the Escape
// keyup never reaches this window (focus in the preview iframe, window blur), and only one is ever registered, even
// when key auto-repeat fires several keydowns.
let isSwallowingKeyUp = false;

function swallowNextEscapeKeyUp() {
	if ( isSwallowingKeyUp ) {
		return;
	}

	isSwallowingKeyUp = true;

	const onKeyUp = ( event: KeyboardEvent ) => {
		if ( event.key === 'Escape' ) {
			event.stopImmediatePropagation();
		}

		window.removeEventListener( 'keyup', onKeyUp, true );
		isSwallowingKeyUp = false;
	};

	window.addEventListener( 'keyup', onKeyUp, true );
}

/**
 * Opened with the mouse, these popovers don't move focus into them, so MUI never sees the Escape key.
 * Close the popover from the window instead (in both cases), and consume the key so the editor's global Esc shortcut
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
