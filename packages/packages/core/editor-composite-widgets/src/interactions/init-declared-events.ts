import { registerDeclaredEventsProvider } from '@elementor/editor-interactions';

import { getDeclaredEvents } from './get-declared-events';

export function initDeclaredEvents() {
	registerDeclaredEventsProvider( getDeclaredEvents );
}
