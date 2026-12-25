import { type StyleDefinition } from '@elementor/editor-styles';
import { type StylesCollection } from '@elementor/editor-styles-repository';
import {
	__createSelector as createSelector,
	__createSlice as createSlice,
	type PayloadAction,
	type SliceState,
} from '@elementor/store';

import { type CompositeWidgetDefinitions } from '../types';
import { partitionBySource } from './partition-by-source';

export const SLICE_NAME = 'compositeWidgets';

type CompositeWidgetsState = {
	code: CompositeWidgetDefinitions;
	site: CompositeWidgetDefinitions;
};

const initialState: CompositeWidgetsState = {
	code: {},
	site: {},
};

export const slice = createSlice( {
	name: SLICE_NAME,
	initialState,
	reducers: {
		load: ( state, { payload }: PayloadAction< CompositeWidgetDefinitions > ) => {
			const { code, site } = partitionBySource( payload );

			state.code = code;
			state.site = site;
		},
	},
} );

const EMPTY_DEFINITIONS: CompositeWidgetDefinitions = {};

export const selectCodeDefinitions = ( state: SliceState< typeof slice > ): CompositeWidgetDefinitions =>
	state[ SLICE_NAME ]?.code ?? EMPTY_DEFINITIONS;

export const selectSiteDefinitions = ( state: SliceState< typeof slice > ): CompositeWidgetDefinitions =>
	state[ SLICE_NAME ]?.site ?? EMPTY_DEFINITIONS;

export const selectDefinitions = createSelector(
	[ selectCodeDefinitions, selectSiteDefinitions ],
	( code, site ): CompositeWidgetDefinitions => ( { ...code, ...site } )
);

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
