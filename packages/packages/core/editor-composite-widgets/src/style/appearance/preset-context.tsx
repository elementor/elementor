import * as React from 'react';
import { createContext, type PropsWithChildren, useContext } from 'react';
import {
	type ElementID,
	getContainer,
	getContainerWidgetMarker,
	styleRerenderEvents,
} from '@elementor/editor-elements';
import { type BreakpointId, useActiveBreakpoint } from '@elementor/editor-responsive';
import { __privateUseListenTo as useListenTo, commandEndEvent } from '@elementor/editor-v1-adapters';

import { type CompositeWidgetPreset } from '../../types';
import { getActivePresetOptionId } from '../../widget-styles/preset-values';
import { isPresetOverridden } from './is-preset-overridden';
import { setPresetValue } from './set-preset-value';

const DESKTOP_BREAKPOINT: BreakpointId = 'desktop';

const PRESET_STATE_EVENTS = [
	...styleRerenderEvents,
	commandEndEvent( 'document/elements/settings' ),
	commandEndEvent( 'document/elements/set-settings' ),
];

type PresetContextValue = {
	preset: CompositeWidgetPreset;
	activeOptionId: string;
	isOverridden: boolean;
	apply: ( optionId: string ) => void;
};

const PresetContext = createContext< PresetContextValue | null >( null );

type PresetProviderProps = PropsWithChildren< {
	rootId: ElementID;
	preset: CompositeWidgetPreset;
} >;

export function PresetProvider( { rootId, preset, children }: PresetProviderProps ) {
	const breakpoint = useActiveBreakpoint() ?? DESKTOP_BREAKPOINT;

	const { activeOptionId, isOverridden } = useListenTo(
		PRESET_STATE_EVENTS,
		() => {
			const optionId = getActivePresetOptionId(
				preset,
				getContainerWidgetMarker( getContainer( rootId ) )?.values
			);

			return {
				activeOptionId: optionId,
				isOverridden: isPresetOverridden( { rootId, preset, optionId, breakpoint } ),
			};
		},
		[ rootId, preset, breakpoint ]
	);

	const apply = ( optionId: string ) => {
		if ( optionId !== activeOptionId ) {
			setPresetValue( { rootId, preset, optionId } );
		}
	};

	return (
		<PresetContext.Provider value={ { preset, activeOptionId, isOverridden, apply } }>
			{ children }
		</PresetContext.Provider>
	);
}

export function usePreset(): PresetContextValue {
	const context = useContext( PresetContext );

	if ( ! context ) {
		throw new Error( 'usePreset must be used within a PresetProvider' );
	}

	return context;
}
