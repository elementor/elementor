import { WIDGET_MARKER_KEYS } from '@elementor/editor-elements';

import { getCompositeWidgetDefinition } from './get-composite-widget-definition';

export type TitledModel = { get: ( key: typeof WIDGET_MARKER_KEYS.widget | 'editor_settings' ) => unknown };

export function getUserTitle( model: TitledModel ): string | null {
	const editorSettings = model.get( 'editor_settings' ) as { title?: string } | undefined;

	return editorSettings?.title || null;
}

export function getWidgetRootTitle( model: TitledModel ): string | null {
	const widget = model.get( WIDGET_MARKER_KEYS.widget ) as { id?: string } | undefined;

	if ( ! widget?.id ) {
		return null;
	}

	return getUserTitle( model ) || getCompositeWidgetDefinition( widget.id )?.title || null;
}
