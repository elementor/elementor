import { getContainerWidgetMarker, type V1Element } from '@elementor/editor-elements';
import { type NotificationData, notify } from '@elementor/editor-notifications';
import { blockCommand } from '@elementor/editor-v1-adapters';
import { __ } from '@wordpress/i18n';

import { getPlaceholderState } from '../handlers/widget-handlers';
import { getCompositeWidgetDefinition } from '../sync/get-composite-widget-definition';
import { isElementLocked, isInsertionLocked } from './find-locking-widget-root';
import { WIDGET_STRUCTURE_ORIGIN } from './widget-structure-origin';

type StructureCommandArgs = {
	container?: V1Element;
	containers?: V1Element[];
	target?: V1Element;
	options?: { origin?: string };
};

const STRUCTURE_CLOSED_NOTIFICATION: NotificationData = {
	type: 'default',
	message: __( 'Elements inside a widget can’t be added, moved or removed.', 'elementor' ),
	id: 'composite-widget-structure-closed',
};

const NEW_COPY_BLOCKED_NOTIFICATION: NotificationData = {
	type: 'default',
	message: __( 'This widget can’t be duplicated or copied.', 'elementor' ),
	id: 'composite-widget-new-copy-blocked',
};

export function initStructureGuards() {
	guardCommand( 'document/elements/create', ( args ) => getContainers( args ).some( isInsertionLocked ) );
	guardCommand( 'document/elements/delete', ( args ) => getContainers( args ).some( isElementLocked ) );
	guardCommand( 'document/elements/move', movesLockedStructure );
	guardCommand( 'document/elements/paste', ( args ) => getContainers( args ).some( isInsertionLocked ) );
	guardNewCopyCommand( 'document/elements/duplicate' );
	guardNewCopyCommand( 'document/elements/copy' );
}

// Locked parts and restricted widget roots, also nested in a copied container, close the command.
function guardNewCopyCommand( command: string ) {
	blockCommand( {
		command,
		condition: ( args ) => {
			const structureArgs = args as StructureCommandArgs;

			if ( WIDGET_STRUCTURE_ORIGIN === structureArgs.options?.origin ) {
				return false;
			}

			const containers = getContainers( structureArgs );

			if ( containers.some( isElementLocked ) ) {
				notify( STRUCTURE_CLOSED_NOTIFICATION );

				return true;
			}

			if ( containers.some( ( container ) => someInTree( container, isRestrictedWidgetRoot ) ) ) {
				notify( NEW_COPY_BLOCKED_NOTIFICATION );

				return true;
			}

			return false;
		},
	} );
}

function isRestrictedWidgetRoot( element: V1Element ): boolean {
	const marker = getContainerWidgetMarker( element );

	if ( ! marker ) {
		return false;
	}

	return !! getPlaceholderState( element.model ) || getCompositeWidgetDefinition( marker.id )?.insertable === false;
}

function someInTree( element: V1Element, predicate: ( element: V1Element ) => boolean ): boolean {
	return predicate( element ) || ( element.children ?? [] ).some( ( child ) => someInTree( child, predicate ) );
}

function guardCommand( command: string, isBlocked: ( args: StructureCommandArgs ) => boolean ) {
	blockCommand( {
		command,
		condition: ( args ) => {
			const structureArgs = args as StructureCommandArgs;

			if ( WIDGET_STRUCTURE_ORIGIN === structureArgs.options?.origin || ! isBlocked( structureArgs ) ) {
				return false;
			}

			notify( STRUCTURE_CLOSED_NOTIFICATION );

			return true;
		},
	} );
}

function movesLockedStructure( args: StructureCommandArgs ): boolean {
	const movesLockedElement = getContainers( args ).some( isElementLocked );
	const movesIntoLockedTarget = !! args.target && isInsertionLocked( args.target );

	return movesLockedElement || movesIntoLockedTarget;
}

function getContainers( args: StructureCommandArgs ): V1Element[] {
	const containers = args.containers ?? [ args.container ];

	return containers.filter( ( container ): container is V1Element => !! container );
}
