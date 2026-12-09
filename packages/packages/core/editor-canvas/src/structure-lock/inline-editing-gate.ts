import { findStructureLockOwner, type V1Element } from '@elementor/editor-elements';

export type StructureLockInlineEditingGuard = ( args: { element: V1Element; prop: string } ) => boolean;

const guards = new Set< StructureLockInlineEditingGuard >();

export function registerStructureLockInlineEditingGuard( guard: StructureLockInlineEditingGuard ) {
	guards.add( guard );
}

export function unregisterStructureLockInlineEditingGuard( guard: StructureLockInlineEditingGuard ) {
	guards.delete( guard );
}

export function isStructureLockInlineEditingAllowed( element: V1Element, prop: string ): boolean {
	if ( ! findStructureLockOwner( element ) ) {
		return true;
	}

	return [ ...guards ].every( ( guard ) => guard( { element, prop } ) );
}
