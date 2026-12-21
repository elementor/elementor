import { injectIntoControlHeader } from '@elementor/editor-controls';
import { __flushAllInjections as flushAllInjections } from '@elementor/locations';

import { RemovablePartControlHeaderSwitch } from '../removable-part-control-header-switch';

const REMOVABLE_PART_CONTROL_HEADER_SWITCH_ID = 'composite-widget-removable-part-switch';

export function setupRemovablePartControlHeaderForTests(): void {
	flushAllInjections();

	injectIntoControlHeader( {
		id: REMOVABLE_PART_CONTROL_HEADER_SWITCH_ID,
		component: RemovablePartControlHeaderSwitch,
		options: { priority: 25, overwrite: true },
	} );
}

export function teardownRemovablePartControlHeaderForTests(): void {
	flushAllInjections();
}