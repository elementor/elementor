import { type Control, type ControlLayout } from '@elementor/editor-elements';

export type RemovablePartFieldSwitchPlacement = 'control-header' | 'labeled-row';

const TWO_COLUMN_QUICK_ACCESS_CONTROL_TYPES: Partial< Record< string, ControlLayout > > = {
	'svg-media': 'two-columns',
	video: 'two-columns',
};

export function getRemovablePartFieldSwitchPlacement( control: Control ): RemovablePartFieldSwitchPlacement {
	const layout = control.value.meta?.layout ?? TWO_COLUMN_QUICK_ACCESS_CONTROL_TYPES[ control.value.type ];

	if ( layout === 'two-columns' ) {
		return 'labeled-row';
	}

	return 'control-header';
}