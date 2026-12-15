import * as React from 'react';
import { ControlFormLabel } from '@elementor/editor-controls';
import { type ElementID } from '@elementor/editor-elements';
import { Grid, Stack, type Theme, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type CompositeWidgetPreset } from '../../types';
import { getPresetControlType, type PresetControlType } from './get-preset-control-type';
import { PresetProvider, usePreset } from './preset-context';
import { PresetSelect, PresetToggle } from './preset-controls';
import { type PresetState } from './use-presets-state';

type PresetLayout = 'row' | 'column';

type PresetControl = {
	Control: React.ComponentType;
	layout: PresetLayout;
};

const PRESET_CONTROLS: Record< PresetControlType, PresetControl > = {
	'inline-toggle': { Control: PresetToggle, layout: 'row' },
	'full-width-toggle': { Control: PresetToggle, layout: 'column' },
	select: { Control: PresetSelect, layout: 'row' },
};

export function getPresetControl( preset: CompositeWidgetPreset ): PresetControl {
	return PRESET_CONTROLS[ getPresetControlType( preset ) ];
}

type Props = {
	rootId: ElementID;
	preset: CompositeWidgetPreset;
	state: PresetState;
};

export function PresetField( { rootId, preset, state }: Props ) {
	return (
		<PresetProvider rootId={ rootId } preset={ preset } state={ state }>
			<PresetFieldContent />
		</PresetProvider>
	);
}

function PresetFieldContent() {
	const { preset, isOverridden } = usePreset();
	const { Control, layout } = getPresetControl( preset );

	return (
		<PresetFieldLayout
			layout={ layout }
			ariaLabel={ `${ preset.label } control` }
			label={ <PresetLabel label={ preset.label } isOverridden={ isOverridden } /> }
		>
			<Control />
		</PresetFieldLayout>
	);
}

type PresetFieldLayoutProps = React.PropsWithChildren< {
	layout: PresetLayout;
	label: React.ReactNode;
	ariaLabel: string;
} >;

function PresetFieldLayout( { layout, label, ariaLabel, children }: PresetFieldLayoutProps ) {
	if ( layout === 'column' ) {
		return (
			<Stack gap={ 0.75 } aria-label={ ariaLabel }>
				{ label }
				{ children }
			</Stack>
		);
	}

	return (
		<Grid container gap={ 2 } alignItems="center" flexWrap="nowrap" aria-label={ ariaLabel }>
			<Grid item xs={ 6 }>
				{ label }
			</Grid>
			<Grid item xs={ 6 } sx={ ( theme: Theme ) => ( { width: `calc(50% - ${ theme.spacing( 2 ) })` } ) }>
				{ children }
			</Grid>
		</Grid>
	);
}

function PresetLabel( { label, isOverridden }: { label: string; isOverridden: boolean } ) {
	return (
		<Stack direction="row" alignItems="center" gap={ 0.5 }>
			<ControlFormLabel>{ label }</ControlFormLabel>
			{ isOverridden && (
				<Typography variant="caption" color="text.tertiary">
					{ __( 'Custom', 'elementor' ) }
				</Typography>
			) }
		</Stack>
	);
}
