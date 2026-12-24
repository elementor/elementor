import { type ElementView } from './types';

// `null` renders the element normally, an empty string renders nothing.
export type ElementPlaceholderResolver = ( model: ElementView[ 'model' ] ) => string | null;

const resolvers = new Set< ElementPlaceholderResolver >();

export function registerElementPlaceholderResolver( resolver: ElementPlaceholderResolver ): () => void {
	resolvers.add( resolver );

	return () => resolvers.delete( resolver );
}

export function getElementPlaceholder( model: ElementView[ 'model' ] ): string | null {
	for ( const resolver of resolvers ) {
		const placeholder = resolver( model );

		if ( placeholder !== null ) {
			return placeholder;
		}
	}

	return null;
}

const PLACEHOLDER_DISABLED_BEHAVIORS = [ 'InlineEditing', 'Draggable', 'Resizable' ];

export function withoutPlaceholderBehaviors< T extends Record< string, unknown > >( behaviors: T ): Partial< T > {
	return Object.fromEntries(
		Object.entries( behaviors ).filter( ( [ key ] ) => ! PLACEHOLDER_DISABLED_BEHAVIORS.includes( key ) )
	) as Partial< T >;
}
