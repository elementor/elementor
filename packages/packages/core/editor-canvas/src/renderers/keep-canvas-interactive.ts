const POINTER_EVENTS_PROP = 'pointer-events';
const NON_INTERACTIVE_VALUE = 'none';

export function keepCanvasInteractive< T extends Record< string, unknown > >( resolvedProps: T ): T {
	if ( resolvedProps[ POINTER_EVENTS_PROP ] !== NON_INTERACTIVE_VALUE ) {
		return resolvedProps;
	}

	const { [ POINTER_EVENTS_PROP ]: _omitted, ...interactiveProps } = resolvedProps;

	return interactiveProps as T;
}
