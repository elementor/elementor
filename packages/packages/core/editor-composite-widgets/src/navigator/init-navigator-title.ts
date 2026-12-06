import { WIDGET_MARKER_KEYS } from '@elementor/editor-elements';

import { getCompositeWidgetDefinition } from '../sync/get-composite-widget-definition';
import { addLegacyFilter } from './add-legacy-filter';
import { humanizePartName } from './humanize-part-name';
import { type ElementModel } from './types';

export const NAVIGATOR_TITLE_FILTER = 'navigator/element/title';

export function initNavigatorTitle() {
	addLegacyFilter( NAVIGATOR_TITLE_FILTER, resolveNavigatorTitle );
}

export function resolveNavigatorTitle( title: string, model: ElementModel ): string {
	if ( hasUserTitle( model ) ) {
		return title;
	}

	const widget = model.get( WIDGET_MARKER_KEYS.widget ) as { id?: string } | undefined;

	if ( widget?.id ) {
		return getCompositeWidgetDefinition( widget.id )?.title || title;
	}

	const part = model.get( WIDGET_MARKER_KEYS.part );

	return typeof part === 'string' && part ? humanizePartName( part ) : title;
}

function hasUserTitle( model: ElementModel ): boolean {
	const editorSettings = model.get( 'editor_settings' ) as { title?: string } | undefined;

	return Boolean( editorSettings?.title );
}
