import { FOLDED_SIDEBAR_CLASSES } from './constants';

let removedClasses = [];

export const expandAdminSidebar = () => {
	removedClasses = FOLDED_SIDEBAR_CLASSES.filter( ( className ) => document.body.classList.contains( className ) );
	removedClasses.forEach( ( className ) => document.body.classList.remove( className ) );
};

export const restoreAdminSidebar = () => {
	removedClasses.forEach( ( className ) => document.body.classList.add( className ) );
	removedClasses = [];
};
