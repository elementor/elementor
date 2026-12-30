import { type Element } from '@elementor/editor-elements';

export type GeneralTabHiddenResolver = ( element: Element ) => boolean;

const resolvers = new Set< GeneralTabHiddenResolver >();

export function registerGeneralTabHiddenResolver( resolver: GeneralTabHiddenResolver ): () => void {
	resolvers.add( resolver );

	return () => resolvers.delete( resolver );
}

export function resolveGeneralTabHidden( element: Element ): boolean {
	return [ ...resolvers ].some( ( resolver ) => resolver( element ) );
}
