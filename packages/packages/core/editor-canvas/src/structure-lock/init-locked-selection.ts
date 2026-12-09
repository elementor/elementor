import { findStructureLockOwner, type V1Element } from '@elementor/editor-elements';
import { registerDataHook } from '@elementor/editor-v1-adapters';

import { isContainerInlineEditable } from '../legacy/replacements/inline-editing/inline-editing-eligibility';
import { requestFieldFocus } from './field-focus-request';

type SelectArgs = {
	container?: V1Element;
	containers?: V1Element[];
};

const SELECT_COMMAND = 'document/elements/select';

export function initLockedSelection() {
	registerDataHook( 'dependency', SELECT_COMMAND, ( args: SelectArgs ) => {
		redirectToLockOwners( args );

		return true;
	} );
}

// Rewriting the args keeps it one select command, so history and the panel see only the owner.
export function redirectToLockOwners( args: SelectArgs ) {
	if ( args.containers ) {
		args.containers = uniqueContainers( args.containers.map( resolveSelectable ) );

		return;
	}

	if ( args.container ) {
		args.container = resolveSelectable( args.container );
	}
}

function resolveSelectable( container: V1Element ): V1Element {
	const owner = findStructureLockOwner( container );

	if ( ! owner ) {
		return container;
	}

	// Inline-editable text keeps focus in the canvas; moving it to the panel field would break inline editing.
	if ( ! isContainerInlineEditable( container ) ) {
		requestFieldFocus( { ownerId: owner.id, targetId: container.id } );
	}

	return owner;
}

function uniqueContainers( containers: V1Element[] ): V1Element[] {
	return containers.filter( ( container, index ) => containers.indexOf( container ) === index );
}
