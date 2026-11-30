import { useEffect, useState } from 'react';
import {
	type ElementID,
	getContainer,
	getContainerWidgetMarker,
	styleRerenderEvents,
} from '@elementor/editor-elements';
import { type BreakpointId, useActiveBreakpoint } from '@elementor/editor-responsive';
import { __privateListenTo as listenTo, commandEndEvent } from '@elementor/editor-v1-adapters';

import { type CompositeWidgetPreset } from '../../types';
import { getActivePresetOptionId } from '../../widget-styles/preset-values';
import { isPresetOverridden, type PartSnapshots } from './is-preset-overridden';

const DESKTOP_BREAKPOINT: BreakpointId = 'desktop';

const PRESETS_STATE_EVENTS = [
	...styleRerenderEvents,
	commandEndEvent( 'document/elements/settings' ),
	commandEndEvent( 'document/elements/set-settings' ),
];

export type PresetState = {
	activeOptionId: string;
	isOverridden: boolean;
};

type PresetsState = Record< string, PresetState >;

// A preset change re-renders the widget's elements, and each one fires the style event, so the state is built once
// per frame for all presets together.
export function usePresetsState( rootId: ElementID, presets: CompositeWidgetPreset[] ): PresetsState {
	const breakpoint = useActiveBreakpoint() ?? DESKTOP_BREAKPOINT;
	const [ state, setState ] = useState( () => getPresetsState( rootId, presets, breakpoint ) );

	useEffect( () => {
		let scheduledFrame: number | null = null;

		const update = () => setState( getPresetsState( rootId, presets, breakpoint ) );

		update();

		const unsubscribe = listenTo( PRESETS_STATE_EVENTS, () => {
			if ( scheduledFrame !== null ) {
				return;
			}

			scheduledFrame = requestAnimationFrame( () => {
				scheduledFrame = null;
				update();
			} );
		} );

		return () => {
			if ( scheduledFrame !== null ) {
				cancelAnimationFrame( scheduledFrame );
			}

			unsubscribe();
		};
	}, [ rootId, presets, breakpoint ] );

	return state;
}

function getPresetsState(
	rootId: ElementID,
	presets: CompositeWidgetPreset[],
	breakpoint: BreakpointId
): PresetsState {
	const values = getContainerWidgetMarker( getContainer( rootId ) )?.values;
	const snapshots: PartSnapshots = new Map();

	return Object.fromEntries(
		presets.map( ( preset ) => {
			const optionId = getActivePresetOptionId( preset, values );

			return [
				preset.id,
				{
					activeOptionId: optionId,
					isOverridden: isPresetOverridden( { rootId, preset, optionId, breakpoint, snapshots } ),
				},
			];
		} )
	);
}
