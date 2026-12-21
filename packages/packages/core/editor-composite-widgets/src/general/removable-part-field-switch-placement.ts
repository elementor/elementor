import { type Control } from '@elementor/editor-elements';

import { QUICK_ACCESS_LAYOUTS } from './quick-access-layouts';

export type RemovablePartFieldSwitchPlacement = 'control-header' | 'labeled-row';

export function getRemovablePartFieldSwitchPlacement( control: Control ): RemovablePartFieldSwitchPlacement {
	const layout = control.value.meta?.layout ?? QUICK_ACCESS_LAYOUTS[ control.value.type ];

	if ( layout === 'two-columns' ) {
		return 'labeled-row';
	}

	return 'control-header';
}
