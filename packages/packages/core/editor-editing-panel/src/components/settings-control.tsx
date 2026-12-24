import * as React from 'react';
import { ControlAdornmentsProvider, type MutedPreview } from '@elementor/editor-controls';
import { type Control, type ControlLayout, type ElementControl } from '@elementor/editor-elements';
import { Box, Divider, Stack, styled } from '@elementor/ui';

import { Control as BaseControl } from '../controls-registry/control';
import { ControlTypeContainer } from '../controls-registry/control-type-container';
import { controlsRegistry, type ControlType } from '../controls-registry/controls-registry';
import { SettingsField } from '../controls-registry/settings-field';
import { getFieldIndicators } from '../field-indicators-registry';
import { ControlLabel } from './control-label';
import { getRemovableActionLabel, hasNoneCell, type Removable, RemovableButton, RemovableCell } from './removable';

// Inline-editing renders its own label above the field. Wrapping the remove button beside the
// control would sit it mid-row next to the text box; those controls take the button as `headerEnd` instead.
// Other `layout: 'custom'` controls are not listed here until they support `headerEnd`.
// Compact media controls (see `hasNoneCell`) take a "None" cell as `endCell` of their bar instead. While the part
// is hidden they draw their preview faint, so the pressed "None" cell is the only strong state, and a click on
// the preview shows the part again (see `MutedPreview`).
const CONTROL_TYPES_WITH_HEADER: string[] = [ 'inline-editing' ];

const Wrapper = styled( 'span' )`
	display: contents;
`;

type SettingsControlProps = {
	control: Control | ElementControl;
	removable?: Removable | null;
};

export const SettingsControl = ( { control, removable }: SettingsControlProps ) => {
	if ( ! removable ) {
		return <SettingsControlContent control={ control } />;
	}

	if ( hasNoneCell( control ) ) {
		return (
			<SettingsControlContent
				control={ control }
				endCell={ <RemovableCell { ...removable } /> }
				mutedPreview={ removable.isShown ? null : getMutedPreview( removable ) }
			/>
		);
	}

	const button = <RemovableButton { ...removable } />;

	if ( CONTROL_TYPES_WITH_HEADER.includes( control.value.type ) ) {
		return <SettingsControlContent control={ control } headerEnd={ button } />;
	}

	return (
		<Stack direction="row" alignItems="center" gap={ 1 }>
			<Box flexGrow={ 1 } minWidth={ 0 }>
				<SettingsControlContent control={ control } />
			</Box>
			{ button }
		</Stack>
	);
};

type SettingsControlContentProps = {
	control: Control | ElementControl;
	headerEnd?: React.ReactNode;
	endCell?: React.ReactNode;
	mutedPreview?: MutedPreview | null;
};

const SettingsControlContent = ( {
	control: { value, type },
	headerEnd,
	endCell,
	mutedPreview,
}: SettingsControlContentProps ) => {
	if ( ! controlsRegistry.get( value.type as ControlType ) ) {
		return null;
	}

	const layout = value.meta?.layout || controlsRegistry.getLayout( value.type as ControlType );
	const controlProps = populateChildControlProps( {
		...value.props,
		...( headerEnd && { headerEnd } ),
		...( endCell && { endCell } ),
		...( mutedPreview && { mutedPreview } ),
	} );

	if ( layout === 'custom' || value.type === 'video' || value.type === 'svg-media' ) {
		controlProps.label = value.label;
	}

	if ( type === 'element-control' ) {
		return <ControlLayout control={ value } layout={ layout } controlProps={ controlProps } />;
	}

	return (
		<SettingsField bind={ value.bind } propDisplayName={ value.label || value.bind }>
			<ControlLayout control={ value } layout={ layout } controlProps={ controlProps } />
		</SettingsField>
	);
};

const ControlLayout = ( {
	control,
	layout,
	controlProps,
}: {
	control: Control[ 'value' ] | ElementControl[ 'value' ];
	layout: ControlLayout;
	controlProps: Record< string, unknown >;
} ) => {
	const controlType = control.type as ControlType;
	return (
		<ControlAdornmentsProvider items={ getFieldIndicators( 'settings' ) }>
			{ control.meta?.topDivider && <Divider /> }
			<Wrapper data-type="settings-field">
				<ControlTypeContainer layout={ layout }>
					{ control.label && layout !== 'custom' ? <ControlLabel>{ control.label }</ControlLabel> : null }
					<BaseControl type={ controlType } props={ controlProps } />
				</ControlTypeContainer>
			</Wrapper>
		</ControlAdornmentsProvider>
	);
};

function getMutedPreview( removable: Removable ): MutedPreview {
	return {
		label: getRemovableActionLabel( false, removable.label.toLowerCase() ),
		onRestore: removable.onToggle,
	};
}

function populateChildControlProps( props: Record< string, unknown > ) {
	if ( props.childControlType ) {
		const childComponent = controlsRegistry.get( props.childControlType as ControlType );
		const childPropType = controlsRegistry.getPropTypeUtil( props.childControlType as ControlType );
		props = {
			...props,
			childControlConfig: {
				component: childComponent,
				props: props.childControlProps || {},
				propTypeUtil: childPropType,
			},
		};
	}

	return props;
}
