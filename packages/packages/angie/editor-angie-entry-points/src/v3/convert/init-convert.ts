import { __privateListenTo as listenTo, isExperimentActive, v1ReadyEvent } from '@elementor/editor-v1-adapters';

import { getExtendedWindow } from '../types';
import { applyAngieConvertWidgetContextMenu } from './apply-angie-convert-widget-entry-point';

const WIDGET_CONTEXT_MENU_FILTER = 'elements/widget/contextMenuGroups';
const COMPOSITE_WIDGETS_EXPERIMENT = 'e_composite_widgets';
const FILTER_PRIORITY = 20;

/**
 * Convert to atomic widget: Angie rebuilds a classic widget as a saved atomic widget.
 * Needs composite widgets, which is where the saved widget lives.
 */
export function initV3ConvertWidget(): void {
	if ( ! isExperimentActive( COMPOSITE_WIDGETS_EXPERIMENT ) ) {
		return;
	}

	listenTo( v1ReadyEvent(), () => {
		const hooks = getExtendedWindow().elementor?.hooks;

		if ( ! hooks?.addFilter ) {
			return;
		}

		hooks.addFilter(
			WIDGET_CONTEXT_MENU_FILTER,
			applyAngieConvertWidgetContextMenu as unknown as (
				behaviors: Record< string, unknown >,
				view: unknown
			) => Record< string, unknown >,
			FILTER_PRIORITY
		);
	} );
}
