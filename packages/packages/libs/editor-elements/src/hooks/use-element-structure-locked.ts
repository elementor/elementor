import { __privateUseListenTo as useListenTo, windowEvent } from '@elementor/editor-v1-adapters';

import { getContainer } from '../sync/get-container';
import { isContainerStructureLocked, STRUCTURE_LOCK_CHANGE_EVENT } from '../sync/structure-lock';
import { type V1Element } from '../sync/types';
import { type ElementID } from '../types';

// Pass the model when the element may render before its canvas view exists, since `getContainer` needs that view.
export const useElementStructureLocked = ( elementId: ElementID, model?: V1Element[ 'model' ] ): boolean => {
	return useListenTo(
		windowEvent( STRUCTURE_LOCK_CHANGE_EVENT ),
		() => isContainerStructureLocked( model ? { model } : getContainer( elementId ) ),
		[ elementId, model ]
	);
};
