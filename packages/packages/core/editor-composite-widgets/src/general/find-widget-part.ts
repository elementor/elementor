import { getAllDescendants, getContainerPart, type V1Element } from '@elementor/editor-elements';

import { findOwnerWidgetRoot } from '../closed-structure/find-locking-widget-root';

export function findWidgetPart( root: V1Element, part: string ): V1Element | null {
	return (
		getAllDescendants( root ).find(
			( element ) => getContainerPart( element ) === part && findOwnerWidgetRoot( element ) === root
		) ?? null
	);
}
