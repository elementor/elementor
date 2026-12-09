import { isContainerStructureLocked, type V1Element } from '@elementor/editor-elements';

type ElementWithModel = Pick< V1Element, 'model' >;

type StructureLockUiCondition = ( element: ElementWithModel ) => boolean;

const conditions = new Map< string, StructureLockUiCondition >();
const registrationListeners = new Set< () => void >();

export function registerStructureLockUi( { id, condition }: { id: string; condition: StructureLockUiCondition } ) {
	conditions.set( id, condition );
	registrationListeners.forEach( ( listener ) => listener() );
}

export function onStructureLockUiRegistered( listener: () => void ) {
	registrationListeners.add( listener );
}

export function isStructureLockUiVisible( element: ElementWithModel ): boolean {
	return Array.from( conditions.values() ).some( ( condition ) => condition( element ) );
}

export function shouldRenderStructureLockIcon( element: ElementWithModel ): boolean {
	return isContainerStructureLocked( element ) || isStructureLockUiVisible( element );
}
