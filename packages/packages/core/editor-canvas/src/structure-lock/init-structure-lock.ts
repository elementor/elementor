import { initLockedInsertion } from './init-locked-insertion';
import { initLockedSelection } from './init-locked-selection';
import { initStructureLockNavigator } from './init-structure-lock-navigator';
import { initStructureLockRowToggle } from './init-structure-lock-row-toggle';

export function initStructureLock() {
	initStructureLockNavigator();
	initLockedSelection();
	initLockedInsertion();
	initStructureLockRowToggle();
}
