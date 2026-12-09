import { useEffect, useRef, useSyncExternalStore } from 'react';
import { type FieldFocusRequest } from '@elementor/editor-canvas';
import { type ElementID, getContainer, getContainerPart, type V1Element } from '@elementor/editor-elements';

type PendingFocus = {
	rootId: ElementID;
	part: string;
};

let pending: PendingFocus | null = null;
const listeners = new Set< () => void >();

export function focusWidgetField( { ownerId, targetId }: FieldFocusRequest ) {
	const part = findClosestPart( getContainer( targetId ), ownerId );

	setPending( part ? { rootId: ownerId, part } : null );
}

export function useFieldFocus< T extends HTMLElement >( { rootId, part }: { rootId?: ElementID; part: string } ) {
	const ref = useRef< T >( null );
	const current = useSyncExternalStore( subscribe, () => pending );
	const isRequested = !! rootId && current?.rootId === rootId && current?.part === part;

	useEffect( () => {
		if ( ! isRequested || ! ref.current ) {
			return;
		}

		ref.current.scrollIntoView( { block: 'center', behavior: 'smooth' } );
		ref.current.querySelector< HTMLElement >( 'input, textarea, [contenteditable="true"]' )?.focus( {
			preventScroll: true,
		} );

		setPending( null );
	}, [ isRequested ] );

	return ref;
}

function findClosestPart( element: V1Element | null, ownerId: ElementID ): string | null {
	for ( let current = element; current && current.id !== ownerId; current = current.parent ?? null ) {
		const part = getContainerPart( current );

		if ( part ) {
			return part;
		}
	}

	return null;
}

function setPending( next: PendingFocus | null ) {
	pending = next;
	listeners.forEach( ( listener ) => listener() );
}

function subscribe( listener: () => void ) {
	listeners.add( listener );

	return () => {
		listeners.delete( listener );
	};
}
