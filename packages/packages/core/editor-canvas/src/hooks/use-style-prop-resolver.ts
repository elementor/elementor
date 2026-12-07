import { useMemo } from 'react';
import { getStylesSchema } from '@elementor/editor-styles';
import { enqueueFont } from '@elementor/editor-v1-adapters';

import { createPropsResolver, type PropsResolver } from '../renderers/create-props-resolver';
import { maybeEnqueueFontFromStyleProp } from '../renderers/enqueue-font-from-style-prop';
import { keepCanvasInteractive } from '../renderers/keep-canvas-interactive';
import { styleTransformersRegistry } from '../style-transformers-registry';

export function useStylePropResolver(): PropsResolver {
	return useMemo( () => {
		const resolve = createPropsResolver( {
			transformers: styleTransformersRegistry,
			schema: getStylesSchema(),
			onPropResolve: ( { propValue, propType } ) => {
				maybeEnqueueFontFromStyleProp( propType, propValue, enqueueFont );
			},
		} );

		return async ( args ) => keepCanvasInteractive( await resolve( args ) );
	}, [] );
}
