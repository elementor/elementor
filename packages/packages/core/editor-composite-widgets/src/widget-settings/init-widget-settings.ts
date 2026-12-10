import { registerElementRenderSettingsResolver } from '@elementor/editor-canvas';

import { getWidgetRenderSettings } from './get-widget-render-settings';

export function initWidgetSettings() {
	registerElementRenderSettingsResolver( getWidgetRenderSettings );
}
