import { useState } from 'react';
import { type Removable } from '@elementor/editor-editing-panel';
import { type ElementID } from '@elementor/editor-elements';

import { setPartEnabled, usePartEnabled } from './part-toggle';

export function useRemovablePart( parentId: ElementID, part: string | null, label: string ): Removable | null {
	const isShown = usePartEnabled( parentId, part );
	// Toggling can replace the clicked button with a new one, which should then get the keyboard focus.
	const [ focusWhenShown, setFocusWhenShown ] = useState< boolean | null >( null );

	if ( ! part ) {
		return null;
	}

	return {
		label,
		isShown,
		onToggle: ( isKeyboard ) => {
			setFocusWhenShown( isKeyboard ? ! isShown : null );
			setPartEnabled( parentId, part, ! isShown );
		},
		shouldTakeFocus: focusWhenShown === isShown,
		onFocusTaken: () => setFocusWhenShown( null ),
	};
}
