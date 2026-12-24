import { __privateListenTo as listenTo, isExperimentActive, v1ReadyEvent } from '@elementor/editor-v1-adapters';

import { getExtendedWindow } from '../types';
import { applyAngieConvertWidgetContextMenu } from './apply-angie-convert-widget-entry-point';
import { applyConvertElementContextMenu, loadConvertibleTypes } from './apply-convert-element-entry-point';

const WIDGET_CONTEXT_MENU_FILTER = 'elements/widget/contextMenuGroups';
const COMPOSITE_WIDGETS_EXPERIMENT = 'e_composite_widgets';
const FILTER_PRIORITY = 20;

type ContextMenuGroups = Parameters< typeof applyAngieConvertWidgetContextMenu >[ 0 ];
type WidgetView = Parameters< typeof applyAngieConvertWidgetContextMenu >[ 1 ];

/**
 * Two ways to convert a classic widget, side by side in its context menu:
 * - Convert to atomic element: the site's legacy converter replaces it on the page (types it maps, no AI).
 * - Convert to atomic widget: Angie rebuilds it as a saved atomic widget; the page is not changed.
 * Both need composite widgets, which is where the saved widget lives.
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

		loadConvertibleTypes();

		const applyConvertActions = ( groups: ContextMenuGroups, view: WidgetView ) =>
			applyConvertElementContextMenu( applyAngieConvertWidgetContextMenu( groups, view ), view );

		hooks.addFilter(
			WIDGET_CONTEXT_MENU_FILTER,
			applyConvertActions as unknown as (
				behaviors: Record< string, unknown >,
				view: unknown
			) => Record< string, unknown >,
			FILTER_PRIORITY
		);
	} );
}
