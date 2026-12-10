import { type Props, type PropsSchema } from '@elementor/editor-props';

import { createPropsResolver } from '../renderers/create-props-resolver';
import { settingsTransformersRegistry } from '../settings-transformers-registry';

export const WIDGET_SETTINGS_RENDER_KEY = 'widget_settings';

export type ElementRenderSettings = {
	id: string;
	schema: PropsSchema;
	props: Props;
};

export type ElementRenderSettingsResolver = ( elementId: string ) => ElementRenderSettings | null;

type ResolvedSettings = { [ key: string ]: unknown };

const resolvers = new Set< ElementRenderSettingsResolver >();

export function registerElementRenderSettingsResolver( resolver: ElementRenderSettingsResolver ): () => void {
	resolvers.add( resolver );

	return () => resolvers.delete( resolver );
}

// Settings that live outside the element's own settings, under a schema its type doesn't know: the canvas twin
// of the `elementor/atomic-widgets/render/widget-settings` PHP filter. They join the resolved settings, so a
// change re-renders the element.
export async function addElementRenderSettings(
	settings: ResolvedSettings,
	elementId: string,
	signal?: AbortSignal
): Promise< ResolvedSettings > {
	const renderSettings = [ ...resolvers ].map( ( resolver ) => resolver( elementId ) ).find( Boolean );

	if ( ! renderSettings ) {
		return settings;
	}

	const resolveProps = createPropsResolver( {
		transformers: settingsTransformersRegistry,
		schema: renderSettings.schema,
	} );

	const values = await resolveProps( { props: renderSettings.props, signal } );

	return { ...settings, [ WIDGET_SETTINGS_RENDER_KEY ]: { id: renderSettings.id, values } };
}
