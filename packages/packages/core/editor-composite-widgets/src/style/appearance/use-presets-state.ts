import {
	type ElementID,
	getContainer,
	getContainerWidgetMarker,
	styleRerenderEvents,
} from '@elementor/editor-elements';
import { type BreakpointId, useActiveBreakpoint } from '@elementor/editor-responsive';
import { commandEndEvent } from '@elementor/editor-v1-adapters';

import { useThrottledListenTo } from '../../hooks/use-throttled-listen-to';
import { type CompositeWidgetPreset } from '../../types';
import { getActivePresetOptionId } from '../../widget-styles/preset-values';
import { createPartSnapshotReader, isPresetOverridden } from './is-preset-overridden';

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

export type PresetsState = Record< string, PresetState >;

// A preset change re-renders the widget's elements, and each one fires the style event, so the state is built once
// per frame for all presets together.
export function usePresetsState( rootId: ElementID, presets: CompositeWidgetPreset[] ): PresetsState {
	const breakpoint = useActiveBreakpoint() ?? DESKTOP_BREAKPOINT;

	return useThrottledListenTo(
		PRESETS_STATE_EVENTS,
		() => getPresetsState( rootId, presets, breakpoint ),
		[ rootId, presets, breakpoint ],
		{ enabled: presets.length > 0 }
	);
}

function getPresetsState(
	rootId: ElementID,
	presets: CompositeWidgetPreset[],
	breakpoint: BreakpointId
): PresetsState {
	const values = getContainerWidgetMarker( getContainer( rootId ) )?.values;
	const readPartSnapshot = createPartSnapshotReader( breakpoint );

	return Object.fromEntries(
		presets.map( ( preset ) => {
			const optionId = getActivePresetOptionId( preset, values );

			return [
				preset.id,
				{
					activeOptionId: optionId,
					isOverridden: isPresetOverridden( { rootId, preset, optionId, readPartSnapshot } ),
				},
			];
		} )
	);
}
