import { registerElementRenderClassesResolver } from '@elementor/editor-canvas';
import { registerAppliedStyleIdsResolver } from '@elementor/editor-editing-panel';
import { stylesRepository } from '@elementor/editor-styles-repository';

import { getElementWidgetClasses } from './get-element-widget-classes';
import { widgetStylesProvider } from './widget-styles-provider';

export function initWidgetStyles() {
	stylesRepository.register( widgetStylesProvider );
	registerElementRenderClassesResolver( getElementWidgetClasses );
	registerAppliedStyleIdsResolver( getElementWidgetClasses );
}
