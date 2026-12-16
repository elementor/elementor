import { type ElementID } from '@elementor/editor-elements';
import { trackEvent } from '@elementor/events';

export type LockToggleSource = 'header' | 'canvas' | 'structure';

// Event names are placeholders until the widget events list is defined.
const LOCKED_EVENT = 'widget_locked';
const UNLOCKED_EVENT = 'widget_unlocked';

export function trackLockChange( elementId: ElementID, locked: boolean, source: LockToggleSource ) {
	trackEvent( {
		eventName: locked ? LOCKED_EVENT : UNLOCKED_EVENT,
		widget_id: elementId,
		location: source,
	} );
}
