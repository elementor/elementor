import * as React from 'react';
import { createContext, type PropsWithChildren, useContext } from 'react';
import { type ElementID } from '@elementor/editor-elements';

import { type CompositeWidgetPreset } from '../../types';
import { setPresetValue } from './set-preset-value';
import { type PresetState } from './use-presets-state';

type PresetContextValue = PresetState & {
	preset: CompositeWidgetPreset;
	apply: ( optionId: string ) => void;
};

const PresetContext = createContext< PresetContextValue | null >( null );

type PresetProviderProps = PropsWithChildren< {
	rootId: ElementID;
	preset: CompositeWidgetPreset;
	state: PresetState;
} >;

export function PresetProvider( { rootId, preset, state, children }: PresetProviderProps ) {
	const { activeOptionId, isOverridden } = state;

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
