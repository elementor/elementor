import { sendPromptToAngie } from '@elementor/editor-mcp';
import { __ } from '@wordpress/i18n';

import { buildAngieV3ConvertWidgetPrompt } from '../../prompts';
import { shouldShowAngieEntryPoints } from '../is-angie-entry-points-enabled';
import { hasConverterMapper } from './apply-convert-element-entry-point';

export const CONVERT_WIDGET_ACTION_NAME = 'convert-to-atomic';

type WidgetModel = {
	get: ( key: string ) => unknown;
	getTitle?: () => string;
};

type WidgetElementView = {
	/** Set before the view is constructed, which is when the context-menu filter runs. */
	options?: { model?: WidgetModel };
	getContainer: () => {
		id: string;
		model: WidgetModel;
	};
};

type ContextMenuAction = {
	name?: string;
	icon?: string;
	title?: string;
	isEnabled?: () => boolean;
	callback?: () => void;
};

type ContextMenuGroup = {
	name: string;
	actions: ContextMenuAction[];
};

type EditorGlobals = {
	elementor?: {
		helpers?: { isAtomicWidget?: ( model: unknown ) => boolean };
		selection?: { isMultiple?: () => boolean };
	};
};

const getEditor = () => ( window as unknown as EditorGlobals ).elementor;

/**
 * The filter runs from the view's `behaviors()`, before the view (and its container) exists,
 * so the model is read from the construction options, the way the legacy view itself does there.
 *
 * @param view
 */
const isClassicWidget = ( view: WidgetElementView ): boolean => {
	const model = view.options?.model;

	if ( ! model || 'widget' !== model.get( 'elType' ) ) {
		return false;
	}

	return ! getEditor()?.helpers?.isAtomicWidget?.( model );
};

export const openAngieToConvertWidget = ( view: WidgetElementView ): void => {
	const container = view.getContainer();

	try {
		sendPromptToAngie(
			buildAngieV3ConvertWidgetPrompt( {
				elementId: container.id,
				widgetTitle: container.model.getTitle?.() ?? '',
			} )
		);
	} catch ( error ) {
		// eslint-disable-next-line no-console
		console.error( 'Failed to open Angie to convert the widget:', error );
	}
};

/**
 * Adds "Convert to atomic widget" to a classic widget's context menu, next to "Save as a global".
 * Angie reads the widget and saves an atomic widget with the same look in My Elements; the page is not changed.
 * Widgets the site's legacy converter maps get "Convert to atomic element" instead, which is exact and needs no AI.
 *
 * @param groups
 * @param currentElement
 */
export function applyAngieConvertWidgetContextMenu(
	groups: ContextMenuGroup[],
	currentElement: WidgetElementView
): ContextMenuGroup[] {
	if ( ! shouldShowAngieEntryPoints() || ! isClassicWidget( currentElement ) ) {
		return groups;
	}

	if ( currentElement.options?.model && hasConverterMapper( currentElement.options.model ) ) {
		return groups;
	}

	const saveGroup = groups.find( ( group ) => 'save' === group.name );

	if ( ! saveGroup || saveGroup.actions.some( ( action ) => CONVERT_WIDGET_ACTION_NAME === action.name ) ) {
		return groups;
	}

	saveGroup.actions.unshift( {
		name: CONVERT_WIDGET_ACTION_NAME,
		icon: 'eicon-ai',
		title: __( 'Convert to atomic widget', 'elementor' ),
		isEnabled: () => ! getEditor()?.selection?.isMultiple?.(),
		callback: () => openAngieToConvertWidget( currentElement ),
	} );

	return groups;
}
