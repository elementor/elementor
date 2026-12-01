export type ElementRenderClassesResolver = ( elementId: string ) => string[];

type ResolvedSettings = { [ key: string ]: unknown };

const resolvers = new Set< ElementRenderClassesResolver >();

export function registerElementRenderClassesResolver( resolver: ElementRenderClassesResolver ): () => void {
	resolvers.add( resolver );

	return () => resolvers.delete( resolver );
}

// Classes that come from the element's context rather than its settings, the canvas twin of the
// `elementor/atomic-widgets/render/classes` PHP filter. They join the resolved settings, so a change
// re-renders the element.
export function addElementRenderClasses( settings: ResolvedSettings, elementId: string ): ResolvedSettings {
	const extraClasses = [ ...resolvers ].flatMap( ( resolver ) => resolver( elementId ) );

	if ( ! extraClasses.length ) {
		return settings;
	}

	const classes = Array.isArray( settings.classes ) ? settings.classes : [];

	return { ...settings, classes: [ ...new Set( [ ...extraClasses, ...classes ] ) ] };
}
