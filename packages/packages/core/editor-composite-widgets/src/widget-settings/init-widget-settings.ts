import { registerElementRenderContextResolver } from '@elementor/editor-canvas';

import { getWidgetRenderContext } from './get-widget-render-context';

export function initWidgetSettings() {
	registerElementRenderContextResolver( getWidgetRenderContext );
}
