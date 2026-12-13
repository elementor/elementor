import { useEffect } from 'react';
import { type PopupState } from '@elementor/ui';

/**
 * These popovers open without moving focus into them, so MUI never sees the Escape key.
 * Close the popover from the document instead.
 * @param popupState
 */
export function useCloseOnEscape( popupState: Pick< PopupState, 'close' | 'isOpen' > ) {
	const { close, isOpen } = popupState;

	useEffect( () => {
		if ( ! isOpen ) {
			return;
		}

		const onKeyDown = ( event: KeyboardEvent ) => {
			if ( event.key === 'Escape' && ! event.defaultPrevented ) {
				close();
			}
		};

		document.addEventListener( 'keydown', onKeyDown );

		return () => document.removeEventListener( 'keydown', onKeyDown );
	}, [ isOpen, close ] );
}
