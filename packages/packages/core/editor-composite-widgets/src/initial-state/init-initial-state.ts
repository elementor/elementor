import { registerElementRenderClassesResolver } from '@elementor/editor-canvas';

import { getInitialStateClasses } from './get-initial-state-classes';

export function initInitialState() {
	registerElementRenderClassesResolver( getInitialStateClasses );
}
