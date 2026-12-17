import { findStructureLockOwner, isInsertionBlockedByStructureLock, type V1Element } from '@elementor/editor-elements';
import { type NotificationData, notify } from '@elementor/editor-notifications';
import { blockCommand } from '@elementor/editor-v1-adapters';
import { __ } from '@wordpress/i18n';

type StructureCommandArgs = {
	container?: V1Element;
	containers?: V1Element[];
	target?: V1Element;
	options?: { origin?: string };
};

const STRUCTURE_LOCKED_NOTIFICATION: NotificationData = {
	type: 'default',
	message: __( 'This element is locked. Unlock it to add or move elements inside.', 'elementor' ),
	id: 'structure-locked',
};

const bypassOrigins = new Set< string >();

// Flows that edit a locked structure on purpose (for example a widget's own repeater) pass one of these origins.
export function registerStructureLockBypassOrigin( origin: string ) {
	bypassOrigins.add( origin );

	return () => {
		bypassOrigins.delete( origin );
	};
}

export function initLockedInsertion() {
	[ 'preview/drop', 'document/elements/create', 'document/elements/paste' ].forEach( ( command ) =>
		guardCommand( command, hasInsertionBlockedContainer )
	);
	guardCommand( 'document/elements/move', movesLockedStructure );
}

function guardCommand( command: string, isBlocked: ( args: StructureCommandArgs ) => boolean ) {
	blockCommand( {
		command,
		condition: ( args ) => {
			const structureArgs = args as StructureCommandArgs;
			const origin = structureArgs.options?.origin;

			if ( ( origin && bypassOrigins.has( origin ) ) || ! isBlocked( structureArgs ) ) {
				return false;
			}

			notify( STRUCTURE_LOCKED_NOTIFICATION );

			return true;
		},
	} );
}

function hasInsertionBlockedContainer( args: StructureCommandArgs ): boolean {
	return getContainers( args ).some( isInsertionBlockedByStructureLock );
}

function movesLockedStructure( args: StructureCommandArgs ): boolean {
	const movesOutOfLockedStructure = getContainers( args ).some(
		( container ) => !! findStructureLockOwner( container )
	);
	const movesIntoLockedStructure = !! args.target && isInsertionBlockedByStructureLock( args.target );

	return movesOutOfLockedStructure || movesIntoLockedStructure;
}

function getContainers( args: StructureCommandArgs ): V1Element[] {
	const containers = args.containers ?? [ args.container ];

	return containers.filter( ( container ): container is V1Element => !! container );
}
