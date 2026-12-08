import { type StyleDefinition } from '@elementor/editor-styles';
import { type StylesCollection } from '@elementor/editor-styles-repository';
import {
	__createSelector as createSelector,
	__createSlice as createSlice,
	type PayloadAction,
	type SliceState,
} from '@elementor/store';

import { type CompositeWidgetDefinitions } from '../types';

export const SLICE_NAME = 'compositeWidgets';

type CompositeWidgetsState = {
	definitions: CompositeWidgetDefinitions;
};

const initialState: CompositeWidgetsState = {
	definitions: {},
};

export const slice = createSlice( {
	name: SLICE_NAME,
	initialState,
	reducers: {
		load: ( state, { payload }: PayloadAction< CompositeWidgetDefinitions > ) => {
			state.definitions = payload;
		},
	},
} );

const EMPTY_DEFINITIONS: CompositeWidgetDefinitions = {};

export const selectDefinitions = ( state: SliceState< typeof slice > ): CompositeWidgetDefinitions =>
	state[ SLICE_NAME ]?.definitions ?? EMPTY_DEFINITIONS;

// Strongest first, like `stylesRepository.all()`: preset options before the part defaults they override.
export const selectWidgetStyles = createSelector( [ selectDefinitions ], ( definitions ): StyleDefinition[] =>
	Object.values( definitions )
		.flatMap( ( definition ) => definition.widget_styles?.styles ?? [] )
		.reverse()
);

export const selectWidgetStylesById = createSelector(
	[ selectWidgetStyles ],
	( styles ): StylesCollection => Object.fromEntries( styles.map( ( style ) => [ style.id, style ] ) )
);
