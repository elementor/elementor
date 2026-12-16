import {
	type ElementID,
	updateElementStructureLocked,
	useElementStructureLocked,
	type V1Element,
} from '@elementor/editor-elements';

import { type LockToggleSource, trackLockChange } from './track-lock-change';

export function useStructureLock( elementId: ElementID, model?: V1Element[ 'model' ] ) {
	const locked = useElementStructureLocked( elementId, model );

	const toggle = ( source: LockToggleSource ) => {
		updateElementStructureLocked( { elementId, locked: ! locked } );
		trackLockChange( elementId, ! locked, source );
	};

	return { locked, toggle };
}
