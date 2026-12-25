export type AppliedStyleIdsResolver = ( elementId: string ) => string[];

const resolvers = new Set< AppliedStyleIdsResolver >();

// Styles an element renders without having them in its classes prop, for example a composite widget part's widget styles.
export function registerAppliedStyleIdsResolver( resolver: AppliedStyleIdsResolver ): () => void {
	resolvers.add( resolver );

	return () => resolvers.delete( resolver );
}

export function getResolvedAppliedStyleIds( elementId: string ): string[] {
	return [ ...resolvers ].flatMap( ( resolver ) => resolver( elementId ) );
}
