import { getElementStylesInheritance, type StylesInheritanceAPI } from '@elementor/editor-editing-panel';
import { type ElementID, getContainer } from '@elementor/editor-elements';
import { type BreakpointId } from '@elementor/editor-responsive';

import { findWidgetParts } from '../../general/find-widget-part';
import { type CompositeWidgetPartStyle, type CompositeWidgetPreset } from '../../types';
import { WIDGET_STYLES_PROVIDER_KEY } from '../../widget-styles/widget-styles-provider';

type PartSnapshot = ReturnType< StylesInheritanceAPI[ 'getSnapshot' ] > | null;

export type PartSnapshotReader = ( elementId: ElementID ) => PartSnapshot;

type IsPresetOverriddenArgs = {
	rootId: ElementID;
	preset: CompositeWidgetPreset;
	optionId: string;
	readPartSnapshot: PartSnapshotReader;
};

type InheritedValue = { provider: string | null };

// The option is overridden when a style above the widget layer (a global class or a local style) wins a prop the
// option sets on one of its parts.
export function isPresetOverridden( { rootId, preset, optionId, readPartSnapshot }: IsPresetOverriddenArgs ): boolean {
	const root = getContainer( rootId );
	const option = preset.options.find( ( { id } ) => id === optionId );

	if ( ! root || ! option ) {
		return false;
	}

	return Object.entries( option.styles ).some( ( [ part, style ] ) => {
		const props = getNormalStateProps( style );

		return findWidgetParts( root, part ).some( ( container ) => {
			const snapshot = readPartSnapshot( container.id );

			return !! snapshot && props.some( ( prop ) => isWidgetValueOverridden( snapshot[ prop ] ) );
		} );
	} );
}

export function createPartSnapshotReader( breakpoint: BreakpointId ): PartSnapshotReader {
	const snapshots = new Map< ElementID, PartSnapshot >();

	return ( elementId ) => {
		if ( ! snapshots.has( elementId ) ) {
			snapshots.set(
				elementId,
				getElementStylesInheritance( elementId )?.getSnapshot( { breakpoint, state: null } ) ?? null
			);
		}

		return snapshots.get( elementId ) ?? null;
	};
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
