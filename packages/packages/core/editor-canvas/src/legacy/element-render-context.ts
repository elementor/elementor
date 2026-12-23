import { type Props, type PropsSchema } from '@elementor/editor-props';

import { createPropsResolver } from '../renderers/create-props-resolver';
import { settingsTransformersRegistry } from '../settings-transformers-registry';

export const HANDLER_SETTINGS_RENDER_KEY = 'handler_settings';
export const HANDLER_PART_RENDER_KEY = 'handler_part';

export type ElementHandlerSettings = {
	handler: string;
	schema: PropsSchema;
	props: Props;
};

export type ElementRenderContext = {
	classes?: string[];
	handlerSettings?: ElementHandlerSettings | null;
	handlerPart?: string | null;
};

export type ElementRenderContextResolver = ( elementId: string ) => ElementRenderContext | null;

export type ElementRenderClassesResolver = ( elementId: string ) => string[];

type ResolvedSettings = { [ key: string ]: unknown };

const resolvers = new Set< ElementRenderContextResolver >();

export function registerElementRenderContextResolver( resolver: ElementRenderContextResolver ): () => void {
	resolvers.add( resolver );

	return () => resolvers.delete( resolver );
}

export function registerElementRenderClassesResolver( resolver: ElementRenderClassesResolver ): () => void {
	return registerElementRenderContextResolver( ( elementId ) => ( { classes: resolver( elementId ) } ) );
}

// What an element renders from its context rather than its settings, the canvas twin of the
// `elementor/atomic-widgets/render/classes`, `elementor/atomic-widgets/render/handler-settings` and
// `elementor/atomic-widgets/render/handler-part` PHP filters.
// It joins the resolved settings, so a change re-renders the element.
export async function addElementRenderContext(
	settings: ResolvedSettings,
	elementId: string,
	signal?: AbortSignal
): Promise< ResolvedSettings > {
	const contexts = [ ...resolvers ].map( ( resolver ) => resolver( elementId ) );
	const withClasses = addClasses(
		settings,
		contexts.flatMap( ( context ) => context?.classes ?? [] )
	);
	const handlerPart = contexts.map( ( context ) => context?.handlerPart ).find( Boolean );
	const withPart = handlerPart ? { ...withClasses, [ HANDLER_PART_RENDER_KEY ]: handlerPart } : withClasses;
	const handlerSettings = contexts.map( ( context ) => context?.handlerSettings ).find( Boolean );

	if ( ! handlerSettings ) {
		return withPart;
	}

	const resolveProps = createPropsResolver( {
		transformers: settingsTransformersRegistry,
		schema: handlerSettings.schema,
	} );

	const values = await resolveProps( { props: handlerSettings.props, signal } );

	return { ...withPart, [ HANDLER_SETTINGS_RENDER_KEY ]: { handler: handlerSettings.handler, values } };
}

function addClasses( settings: ResolvedSettings, extraClasses: string[] ): ResolvedSettings {
	if ( ! extraClasses.length ) {
		return settings;
	}

	const classes = Array.isArray( settings.classes ) ? settings.classes : [];

	return { ...settings, classes: [ ...new Set( [ ...extraClasses, ...classes ] ) ] };
}
