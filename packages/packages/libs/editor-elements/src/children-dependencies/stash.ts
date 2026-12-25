import { getSessionStorageItem, removeSessionStorageItem, setSessionStorageItem } from '@elementor/session';

import { type V1ElementData } from '../sync/types';
import { type ChildrenStash } from './types';

const STASH_KEY_PREFIX = 'elementor/editor-state';
const DEFAULT_KEY_SEGMENT = 'children-deps';

export function createChildrenStash( keySegment: string = DEFAULT_KEY_SEGMENT ): ChildrenStash {
	return {
		get( elementId, childType ) {
			return getSessionStorageItem< V1ElementData >( buildStashKey( elementId, keySegment, childType ) );
		},
		save( elementId, childType, data ) {
			setSessionStorageItem( buildStashKey( elementId, keySegment, childType ), data );
		},
		clear( elementId, childType ) {
			removeSessionStorageItem( buildStashKey( elementId, keySegment, childType ) );
		},
		clearAllForElement( elementId ) {
			const prefix = buildElementStashPrefix( elementId, keySegment );

			for ( let index = sessionStorage.length - 1; index >= 0; index-- ) {
				const key = sessionStorage.key( index );

				if ( key?.startsWith( prefix ) ) {
					removeSessionStorageItem( key );
				}
			}
		},
	};
}

function buildStashKey( elementId: string, keySegment: string, childType: string ): string {
	return `${ STASH_KEY_PREFIX }/${ elementId }/${ keySegment }/${ childType }`;
}

function buildElementStashPrefix( elementId: string, keySegment: string ): string {
	return `${ STASH_KEY_PREFIX }/${ elementId }/${ keySegment }/`;
}
