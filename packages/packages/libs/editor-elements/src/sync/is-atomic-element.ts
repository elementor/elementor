import { getWidgetsCache } from './get-widgets-cache';

// Whether an element type is a V4 (atomic) element: an atomic widget, or a compound element built from them.
export function isAtomicElement( type: string | null | undefined ): boolean {
	if ( ! type ) {
		return false;
	}

	const elementConfig = getWidgetsCache()?.[ type ];

	return !! elementConfig?.atomic_props_schema || !! elementConfig?.meta?.is_compound;
}
