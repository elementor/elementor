import { getElementStylesInheritance } from '@elementor/editor-editing-panel';
import { type ElementID, getContainer } from '@elementor/editor-elements';
import { type BreakpointId } from '@elementor/editor-responsive';

import { findWidgetParts } from '../../general/find-widget-part';
import { type CompositeWidgetPartStyle, type CompositeWidgetPreset } from '../../types';
import { WIDGET_STYLES_PROVIDER_KEY } from '../../widget-styles/widget-styles-provider';

type IsPresetOverriddenArgs = {
	rootId: ElementID;
	preset: CompositeWidgetPreset;
	optionId: string;
	breakpoint: BreakpointId;
};

type InheritedValue = { provider: string | null };

// The option is overridden when a style above the widget layer (a global class or a local style) wins a prop the
// option sets on one of its parts.
export function isPresetOverridden( { rootId, preset, optionId, breakpoint }: IsPresetOverriddenArgs ): boolean {
	const root = getContainer( rootId );
	const option = preset.options.find( ( { id } ) => id === optionId );

	if ( ! root || ! option ) {
		return false;
	}

	return Object.entries( option.styles ).some( ( [ part, style ] ) => {
		const props = getNormalStateProps( style );

		return findWidgetParts( root, part ).some( ( container ) => {
			const snapshot = getElementStylesInheritance( container.id )?.getSnapshot( { breakpoint, state: null } );

			return !! snapshot && props.some( ( prop ) => isWidgetValueOverridden( snapshot[ prop ] ) );
		} );
	} );
}

function getNormalStateProps( style: CompositeWidgetPartStyle ): string[] {
	const props = style.variants
		.filter( ( { meta } ) => ! meta.state )
		.flatMap( ( { props: variantProps } ) => Object.keys( variantProps ) );

	return [ ...new Set( props ) ];
}

function isWidgetValueOverridden( chain: InheritedValue[] | undefined ): boolean {
	return ( chain ?? [] ).findIndex( ( { provider } ) => provider === WIDGET_STYLES_PROVIDER_KEY ) > 0;
}
