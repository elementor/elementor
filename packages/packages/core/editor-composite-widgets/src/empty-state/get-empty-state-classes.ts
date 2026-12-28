import { type ElementID, getContainer, getContainerPart, getContainerWidgetMarker } from '@elementor/editor-elements';

import { findOwnerWidgetRoot } from '../closed-structure/find-locking-widget-root';
import { getCompositeWidgetDefinition } from '../sync/get-composite-widget-definition';

export const EMPTY_STATE = 'e--empty';

const INVISIBLE_CHARACTERS = /[\s\u00a0\u200b\ufeff]+/g;
const ENTITIES = /&(nbsp|#160|#x0*a0|ensp|emsp|thinsp|zwsp|#8203|#x200b);/gi;
const TAGS = /<[^>]*>/g;

// Same rule as the PHP `Empty_States`. A setting that isn't set shows its element's default text, and a dynamic value
// is only known to the server, so neither counts as empty here.
export function getEmptyStateClasses( elementId: ElementID ): string[] {
	const container = getContainer( elementId );
	const part = getContainerPart( container );
	const root = container && part ? findOwnerWidgetRoot( container ) : null;
	const marker = getContainerWidgetMarker( root );
	const definition = marker ? getCompositeWidgetDefinition( marker.id ) : null;
	const emptyState = definition?.empty_states?.find( ( state ) => state.part === part );

	if ( ! container || ! emptyState ) {
		return [];
	}

	return isEmptyText( container.settings?.get( emptyState.prop ) ) ? [ EMPTY_STATE ] : [];
}

function isEmptyText( propValue: unknown ): boolean {
	const value = ( propValue as { value?: unknown } | null )?.value;

	if ( typeof value !== 'string' ) {
		return false;
	}

	return value.replace( TAGS, '' ).replace( ENTITIES, '' ).replace( INVISIBLE_CHARACTERS, '' ) === '';
}
