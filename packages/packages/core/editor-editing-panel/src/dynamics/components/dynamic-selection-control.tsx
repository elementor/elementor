import * as React from 'react';
import {
	type ControlComponent,
	ControlFormLabel,
	PropKeyProvider,
	PropProvider,
	useBoundProp,
	useControlPopoverAnchor,
} from '@elementor/editor-controls';
import type { Control, ControlLayout, ControlsSection } from '@elementor/editor-elements';
import { PopoverHeader, SectionPopoverBody } from '@elementor/editor-ui';
import { DatabaseIcon, SettingsIcon, XIcon } from '@elementor/icons';
import {
	bindPopover,
	bindTrigger,
	Box,
	Divider,
	Grid,
	IconButton,
	Popover,
	Stack,
	Tab,
	TabPanel,
	Tabs,
	UnstableTag as Tag,
	usePopupState,
	useTabs,
} from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { Control as BaseControl } from '../../controls-registry/control';
import { controlsRegistry, type ControlType } from '../../controls-registry/controls-registry';
import { createTopLevelObjectType } from '../../controls-registry/create-top-level-object-type';
import { useLicenseConfig } from '../../hooks/use-license-config';
import { usePersistDynamicValue } from '../../hooks/use-persist-dynamic-value';
import { DynamicControl } from '../dynamic-control';
import { useDynamicTag } from '../hooks/use-dynamic-tag';
import { type DynamicTag } from '../types';
import { dynamicPropTypeUtil, isDynamicTagSupported } from '../utils';
import { DynamicSelection } from './dynamic-selection';

const SIZE = 'tiny';

const tagsWithoutTabs = [ 'popup' ];

export const DynamicSelectionControl = ( { OriginalControl, ...props }: { OriginalControl?: ControlComponent } ) => {
	const { setValue: setAnyValue, propType } = useBoundProp();
	const { bind, value } = useBoundProp( dynamicPropTypeUtil );
	const { expired: readonly } = useLicenseConfig();
	const originalPropType = createTopLevelObjectType( {
		schema: {
			[ bind ]: propType,
		},
	} );

	const [ propValueFromHistory ] = usePersistDynamicValue( bind );
	const selectionPopoverState = usePopupState( { variant: 'popover' } );
	const settingsPopoverState = usePopupState( { variant: 'popover' } );
	const popoverAnchor = useControlPopoverAnchor();

	const { name: tagName = '' } = value;
	const dynamicTag = useDynamicTag( tagName );

	if ( ! isDynamicTagSupported( tagName ) && OriginalControl ) {
		return (
			<PropProvider propType={ originalPropType } value={ { [ bind ]: null } } setValue={ setAnyValue }>
				<PropKeyProvider bind={ bind }>
					<OriginalControl { ...props } />
				</PropKeyProvider>
			</PropProvider>
		);
	}

	const removeDynamicTag = () => {
		setAnyValue( propValueFromHistory ?? null );
	};

	if ( ! dynamicTag ) {
		throw new Error( `Dynamic tag ${ tagName } not found` );
	}

	return (
		<Box>
			<Tag
				fullWidth
				// Keep the settings button showing while its popover is open, like the repeater's items.
				showActionsOnHover={ ! settingsPopoverState.isOpen }
				label={ dynamicTag.label }
				startIcon={ <DatabaseIcon fontSize={ SIZE } /> }
				{ ...bindTrigger( selectionPopoverState ) }
				actions={
					<>
						<DynamicSettingsButton
							dynamicTag={ dynamicTag }
							disabled={ readonly }
							popupState={ settingsPopoverState }
						/>
						<IconButton
							size={ SIZE }
							onClick={ removeDynamicTag }
							aria-label={ __( 'Remove dynamic value', 'elementor' ) }
						>
							<XIcon fontSize={ SIZE } />
						</IconButton>
					</>
				}
			/>
			<Popover
				disablePortal
				disableScrollLock
				anchorOrigin={ { vertical: 'bottom', horizontal: 'right' } }
				transformOrigin={ { vertical: 'top', horizontal: 'right' } }
				PaperProps={ {
					sx: { my: 1 },
				} }
				{ ...bindPopover( selectionPopoverState ) }
				anchorEl={ popoverAnchor?.current ?? selectionPopoverState.anchorEl }
			>
				<SectionPopoverBody aria-label={ __( 'Dynamic tags', 'elementor' ) }>
					<DynamicSelection close={ selectionPopoverState.close } expired={ readonly } />
				</SectionPopoverBody>
			</Popover>
			<DynamicSettingsPopoverBody dynamicTag={ dynamicTag } popupState={ settingsPopoverState } />
		</Box>
	);
};

type PopupState = ReturnType< typeof usePopupState >;

type DynamicSettingsProps = {
	dynamicTag: DynamicTag;
	popupState: PopupState;
};

const hasDynamicSettings = ( dynamicTag: DynamicTag ) => !! dynamicTag.atomic_controls.length;

// The settings button and its popover, sharing one open state.
export const DynamicSettingsPopover = ( {
	dynamicTag,
	disabled = false,
}: {
	dynamicTag: DynamicTag;
	disabled?: boolean;
} ) => {
	const popupState = usePopupState( { variant: 'popover' } );

	return (
		<>
			<DynamicSettingsButton dynamicTag={ dynamicTag } disabled={ disabled } popupState={ popupState } />
			<DynamicSettingsPopoverBody dynamicTag={ dynamicTag } popupState={ popupState } />
		</>
	);
};

const DynamicSettingsButton = ( {
	dynamicTag,
	disabled = false,
	popupState,
}: DynamicSettingsProps & { disabled?: boolean } ) => {
	if ( ! hasDynamicSettings( dynamicTag ) ) {
		return null;
	}

	return (
		<IconButton
			size={ SIZE }
			disabled={ disabled }
			{ ...( ! disabled && bindTrigger( popupState ) ) }
			aria-label={ __( 'Dynamic settings', 'elementor' ) }
		>
			<SettingsIcon fontSize={ SIZE } />
		</IconButton>
	);
};

// Rendered beside the tag, not inside its actions, so hiding the actions on hover out doesn't hide it.
const DynamicSettingsPopoverBody = ( { dynamicTag, popupState }: DynamicSettingsProps ) => {
	const popoverAnchor = useControlPopoverAnchor();

	if ( ! hasDynamicSettings( dynamicTag ) ) {
		return null;
	}

	return (
		<Popover
			disablePortal
			disableScrollLock
			anchorOrigin={ { vertical: 'bottom', horizontal: 'right' } }
			transformOrigin={ { vertical: 'top', horizontal: 'right' } }
			PaperProps={ {
				sx: { my: 1 },
			} }
			{ ...bindPopover( popupState ) }
			anchorEl={ popoverAnchor?.current ?? popupState.anchorEl }
		>
			<SectionPopoverBody aria-label={ __( 'Dynamic settings', 'elementor' ) }>
				<PopoverHeader
					title={ dynamicTag.label }
					onClose={ popupState.close }
					icon={ <DatabaseIcon fontSize={ SIZE } /> }
				/>
				<DynamicSettings controls={ dynamicTag.atomic_controls } tagName={ dynamicTag.name } />
			</SectionPopoverBody>
		</Popover>
	);
};

const DynamicSettings = ( { controls, tagName }: { controls: DynamicTag[ 'atomic_controls' ]; tagName: string } ) => {
	const tabs = controls.filter( ( { type } ) => type === 'section' ) as ControlsSection[];
	const { getTabsProps, getTabProps, getTabPanelProps } = useTabs< number >( 0 );

	if ( ! tabs.length ) {
		// Dynamic must have hierarchical controls.
		return null;
	}

	if ( tagsWithoutTabs.includes( tagName ) ) {
		const singleTab = tabs[ 0 ];
		return (
			<>
				<Divider />
				<ControlsItemsStack items={ singleTab.value.items } />
			</>
		);
	}

	return (
		<>
			{ tabs.length > 1 && (
				<Tabs size="small" variant="fullWidth" { ...getTabsProps() }>
					{ tabs.map( ( { value }, index ) => (
						<Tab
							key={ index }
							label={ value.label }
							sx={ { px: 1, py: 0.5 } }
							{ ...getTabProps( index ) }
						/>
					) ) }
				</Tabs>
			) }
			<Divider />
			{ tabs.map( ( { value }, index ) => {
				return (
					<TabPanel
						key={ index }
						sx={ { flexGrow: 1, py: 0, overflowY: 'auto' } }
						{ ...getTabPanelProps( index ) }
					>
						<ControlsItemsStack items={ value.items } />
					</TabPanel>
				);
			} ) }
		</>
	);
};

const LAYOUT_OVERRIDE_FIELDS = {
	separator: 'two-columns',
	action: 'full',
	off_canvas: 'full',
	type: 'two-columns',
} as const;

const DYNAMIC_TAG_LAYOUT_OVERRIDES = {
	select: 'full',
} as const;

const getLayout = ( control: Control[ 'value' ] ): ControlLayout => {
	const dynamicOverride = DYNAMIC_TAG_LAYOUT_OVERRIDES[ control.type as keyof typeof DYNAMIC_TAG_LAYOUT_OVERRIDES ];
	if ( dynamicOverride ) {
		return dynamicOverride;
	}

	return (
		LAYOUT_OVERRIDE_FIELDS[ control.bind as keyof typeof LAYOUT_OVERRIDE_FIELDS ] ??
		controlsRegistry.getLayout( control.type as ControlType )
	);
};

const Control = ( { control }: { control: Control[ 'value' ] } ) => {
	if ( ! controlsRegistry.get( control.type as ControlType ) ) {
		return null;
	}

	const layout = getLayout( control );

	const shouldDisablePortal = control.type === 'select';
	const baseControlProps = shouldDisablePortal
		? {
				...control.props,
				MenuProps: {
					...( control.props?.MenuProps ?? {} ),
					disablePortal: true,
				},
		  }
		: { ...control.props };
	const controlProps = {
		...baseControlProps,
		ariaLabel: control.label,
	} as typeof baseControlProps & { ariaLabel?: string };
	const isSwitchControl = control.type === 'switch';
	const layoutStyleProps =
		layout === 'two-columns'
			? {
					display: 'grid',
					gridTemplateColumns: isSwitchControl ? 'minmax(0, 1fr) max-content' : '1fr 1fr',
			  }
			: {};

	return (
		<DynamicControl bind={ control.bind }>
			<Grid container gap={ 0.75 } sx={ layoutStyleProps }>
				{ control.label ? (
					<Grid item xs={ 12 }>
						<ControlFormLabel>{ control.label }</ControlFormLabel>
					</Grid>
				) : null }
				<Grid item xs={ 12 }>
					<BaseControl type={ control.type as ControlType } props={ controlProps } />
				</Grid>
			</Grid>
		</DynamicControl>
	);
};

function ControlsItemsStack( { items }: { items: ControlsSection[ 'value' ][ 'items' ] } ) {
	return (
		<Stack p={ 2 } gap={ 2 } sx={ { overflowY: 'auto' } }>
			{ items.map( ( item ) =>
				item.type === 'control' ? <Control key={ item.value.bind } control={ item.value } /> : null
			) }
		</Stack>
	);
}
