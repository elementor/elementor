import { getLegacyWindow } from './legacy/types';

export function isCustomCssAvailable() {
	return !! getLegacyWindow().elementor?.config?.structureIndications?.isCustomCssAvailable;
}
