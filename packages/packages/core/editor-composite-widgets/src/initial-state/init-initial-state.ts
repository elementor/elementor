import { registerElementRenderClassesResolver } from '@elementor/editor-canvas';
import { __privateListenTo as listenTo } from '@elementor/editor-v1-adapters';
import { throttleToFrame } from '@elementor/utils';

import { PART_STRUCTURE_EVENTS } from '../general/part-structure-events';
import { refreshInitialStates, resolveInitialStateClasses } from './refresh-initial-states';

export function initInitialState() {
	registerElementRenderClassesResolver( resolveInitialStateClasses );

	const scheduleRefresh = throttleToFrame( refreshInitialStates );

	listenTo( PART_STRUCTURE_EVENTS, () => scheduleRefresh() );
}
