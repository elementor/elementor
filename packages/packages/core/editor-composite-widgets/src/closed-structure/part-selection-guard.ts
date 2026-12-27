import { getContainerWidgetMarker, type V1Element } from '@elementor/editor-elements';
import { type NotificationData, notify } from '@elementor/editor-notifications';
import { blockCommand } from '@elementor/editor-v1-adapters';
import { __ } from '@wordpress/i18n';

import { getCompositeWidgetDefinition } from '../sync/get-composite-widget-definition';
import { findLockingWidgetRoot, isElementLocked } from './find-locking-widget-root';

type SelectCommandArgs = {
	container?: V1Element;
};

const PARTS_LOCKED_NOTIFICATION: NotificationData = {
	type: 'default',
	message: __( 'Only this widget’s own settings can be edited. Select the widget to change them.', 'elementor' ),
	id: 'composite-widget-parts-locked',
};

// The widget's own fields (general and quick edit) sit on the root, so blocking part selection leaves only them.
export function initPartSelectionGuard() {
	blockCommand( {
		command: 'document/elements/select',
		condition: ( args ) => {
			const { container } = args as SelectCommandArgs;

			if ( ! container || ! isPartOfLockedPartsWidget( container ) ) {
				return false;
			}

			notify( PARTS_LOCKED_NOTIFICATION );

			return true;
		},
	} );
}

export function isPartOfLockedPartsWidget( element: V1Element ): boolean {
	if ( ! isElementLocked( element ) ) {
		return false;
	}

	const marker = getContainerWidgetMarker( findLockingWidgetRoot( element.parent ) );
	const definition = marker ? getCompositeWidgetDefinition( marker.id ) : null;

	return definition?.parts_editable === false;
}
