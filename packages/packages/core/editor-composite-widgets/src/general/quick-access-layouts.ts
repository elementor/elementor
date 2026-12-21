import { type ControlLayout } from '@elementor/editor-elements';

// Compact controls that sit beside their label instead of under it.
export const QUICK_ACCESS_LAYOUTS: Partial< Record< string, ControlLayout > > = {
	'svg-media': 'two-columns',
	video: 'two-columns',
};
