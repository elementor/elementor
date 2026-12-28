import { type CompositeWidgetPreset } from '../../types';

export type PresetControlType = 'toggle' | 'select';

const MAX_TOGGLE_OPTIONS = 3;

export function getPresetControlType( preset: CompositeWidgetPreset ): PresetControlType {
	return preset.options.length <= MAX_TOGGLE_OPTIONS ? 'toggle' : 'select';
}
