import { initLockedInsertion } from './init-locked-insertion';
import { initLockedSelection } from './init-locked-selection';
import { initStructureLockNavigator } from './init-structure-lock-navigator';

export function initStructureLock() {
	initStructureLockNavigator();
	initLockedSelection();
	initLockedInsertion();
}
