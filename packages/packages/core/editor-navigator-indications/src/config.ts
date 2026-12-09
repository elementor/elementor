import { getElementorConfig } from '@elementor/editor-v1-adapters';

type StructureIndicationsConfig = {
	structureIndications?: {
		isCustomCssAvailable?: boolean;
	};
};

export function isCustomCssAvailable() {
	return !! ( getElementorConfig() as StructureIndicationsConfig ).structureIndications?.isCustomCssAvailable;
}
