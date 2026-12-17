import * as React from 'react';
import { useMemo, useRef, useState } from 'react';
import { setDocumentModifiedStatus } from '@elementor/editor-documents';
import { PanelBody, PanelHeader, PanelHeaderTitle } from '@elementor/editor-panels';
import { ComponentPropListIcon, FolderPlusIcon, XIcon } from '@elementor/icons';
import { Divider, IconButton, List, Stack, Tooltip } from '@elementor/ui';
import { generateUniqueId } from '@elementor/utils';
import { __ } from '@wordpress/i18n';

import { useSanitizeOverridableProps } from '../../../hooks/use-sanitize-overridable-props';
import { useCurrentComponentId } from '../../../store/store';
import { type OverridablePropsGroup } from '../../../types';
import { addOverridableGroup } from '../../store/actions/add-overridable-group';
import { deleteComponentOverridableProp } from '../../store/actions/delete-component-overridable-prop';
import { deleteOverridableGroup } from '../../store/actions/delete-overridable-group';
import { reorderGroupProps } from '../../store/actions/reorder-group-props';
import { reorderOverridableGroups } from '../../store/actions/reorder-overridable-groups';
import { updateOverridablePropParams } from '../../store/actions/update-overridable-prop-params';
import { COMPONENT_PROP_GROUP_HEADERS_KEY } from './component-properties-sortable-ids';
import { MultiGroupPropertiesGroup } from './multi-group-properties-group';
import { PropertiesEmptyState } from './properties-empty-state';
import { PropertiesGroup } from './properties-group';
import {
	isMultiGroupSortingEnabled,
	MultiSortableGroup,
	MultiSortableItem,
	type MultiSortableItemRenderProps,
	MultiSortableRoot,
	SortableItem,
	SortableProvider,
} from './sortable';
import { useCurrentEditableItem } from './use-current-editable-item';
import { useMultiSortableSync } from './use-multi-sortable-sync';
import { generateUniqueLabel } from './utils/generate-unique-label';

type Props = {
	onClose: () => void;
};

export function ComponentPropertiesPanelContent( { onClose }: Props ) {
	const currentComponentId = useCurrentComponentId();
	const overridableProps = useSanitizeOverridableProps( currentComponentId );
	const [ isAddingGroup, setIsAddingGroup ] = useState( false );
	const introductionRef = useRef< HTMLButtonElement >( null );
	const groupLabelEditable = useCurrentEditableItem();

	const groups = useMemo( () => {
		if ( ! overridableProps ) {
			return [];
		}

		return overridableProps.groups.order
			.map( ( groupId ) => overridableProps.groups.items[ groupId ] ?? null )
			.filter( Boolean );
	}, [ overridableProps ] );

	const allGroupsForSelect = useMemo(
		() => groups.map( ( group ) => ( { value: group.id, label: group.label } ) ),
		[ groups ]
	);

	if ( ! currentComponentId || ! overridableProps ) {
		return null;
	}

	const hasGroups = groups.length > 0;
	const showEmptyState = ! hasGroups && ! isAddingGroup;

	const handleAddGroupClick = () => {
		if ( isAddingGroup ) {
			return;
		}

		const newGroupId = generateUniqueId( 'group' );
		const newLabel = generateUniqueLabel( groups );

		addOverridableGroup( {
			componentId: currentComponentId,
			groupId: newGroupId,
			label: newLabel,
			executedBy: 'user',
		} );
		setDocumentModifiedStatus( true );
		setIsAddingGroup( false );

		groupLabelEditable.setEditingGroupId( newGroupId );
	};

	const handlePropertyDelete = ( propKey: string ) => {
		deleteComponentOverridableProp( { componentId: currentComponentId, propKey, executedBy: 'user' } );
		setDocumentModifiedStatus( true );
	};

	const handlePropertyUpdate = ( overrideKey: string, data: { label: string; group: string | null } ) => {
		updateOverridablePropParams( {
			componentId: currentComponentId,
			overrideKey,
			label: data.label,
			groupId: data.group,
		} );
		setDocumentModifiedStatus( true );
	};

	const handleGroupDelete = ( groupId: string ) => {
		deleteOverridableGroup( { componentId: currentComponentId, groupId } );
		setDocumentModifiedStatus( true );
	};

	return (
		<>
			<PanelHeader
				sx={ { justifyContent: 'start', pl: 1.5, pr: 1, py: 1 } }
				data-testid="component-property-panel-header"
			>
				<Stack direction="row" alignItems="center" gap={ 0.5 } flexGrow={ 1 }>
					<ComponentPropListIcon fontSize="tiny" />
					<PanelHeaderTitle variant="subtitle2">
						{ __( 'Component properties', 'elementor' ) }
					</PanelHeaderTitle>
				</Stack>

				{ ! showEmptyState && (
					<Tooltip title={ __( 'Add new group', 'elementor' ) }>
						<IconButton
							size="tiny"
							aria-label={ __( 'Add new group', 'elementor' ) }
							onClick={ handleAddGroupClick }
						>
							<FolderPlusIcon fontSize="tiny" />
						</IconButton>
					</Tooltip>
				) }

				<Tooltip title={ __( 'Close panel', 'elementor' ) }>
					<IconButton
						ref={ introductionRef }
						size="tiny"
						aria-label={ __( 'Close panel', 'elementor' ) }
						onClick={ onClose }
					>
						<XIcon fontSize="tiny" />
					</IconButton>
				</Tooltip>
			</PanelHeader>

			<Divider />

			<PanelBody>
				{ showEmptyState ? (
					<PropertiesEmptyState introductionRef={ introductionRef } />
				) : (
					<List sx={ { p: 2, display: 'flex', flexDirection: 'column', gap: 2 } }>
						{ isMultiGroupSortingEnabled ? (
							<MultiGroupSortableContent
								currentComponentId={ currentComponentId }
								overridableProps={ overridableProps }
								groups={ groups }
								allGroupsForSelect={ allGroupsForSelect }
								groupLabelEditable={ groupLabelEditable }
								setIsAddingGroup={ setIsAddingGroup }
								onPropertyDelete={ handlePropertyDelete }
								onPropertyUpdate={ handlePropertyUpdate }
								onGroupDelete={ handleGroupDelete }
							/>
						) : (
							<LegacySortableContent
								currentComponentId={ currentComponentId }
								overridableProps={ overridableProps }
								groups={ groups }
								allGroupsForSelect={ allGroupsForSelect }
								groupLabelEditable={ groupLabelEditable }
								setIsAddingGroup={ setIsAddingGroup }
								onPropertyDelete={ handlePropertyDelete }
								onPropertyUpdate={ handlePropertyUpdate }
								onGroupDelete={ handleGroupDelete }
							/>
						) }
					</List>
				) }
			</PanelBody>
		</>
	);
}

type SortableContentProps = {
	currentComponentId: number;
	overridableProps: NonNullable< ReturnType< typeof useSanitizeOverridableProps > >;
	groups: OverridablePropsGroup[];
	allGroupsForSelect: { value: string; label: string }[];
	groupLabelEditable: ReturnType< typeof useCurrentEditableItem >;
	setIsAddingGroup: ( isAddingGroup: boolean ) => void;
	onPropertyDelete: ( propKey: string ) => void;
	onPropertyUpdate: ( overrideKey: string, data: { label: string; group: string | null } ) => void;
	onGroupDelete: ( groupId: string ) => void;
};

function LegacySortableContent( {
	currentComponentId,
	overridableProps,
	groups,
	allGroupsForSelect,
	groupLabelEditable,
	setIsAddingGroup,
	onPropertyDelete,
	onPropertyUpdate,
	onGroupDelete,
}: SortableContentProps ) {
	const groupIds = overridableProps.groups.order;

	const handleGroupsReorder = ( newOrder: string[] ) => {
		reorderOverridableGroups( { componentId: currentComponentId, newOrder } );
		setDocumentModifiedStatus( true );
	};

	const handlePropsReorder = ( groupId: string, newPropsOrder: string[] ) => {
		reorderGroupProps( { componentId: currentComponentId, groupId, newPropsOrder } );
		setDocumentModifiedStatus( true );
	};

	return (
		<SortableProvider value={ groupIds } onChange={ handleGroupsReorder }>
			{ groups.map( ( group ) => (
				<SortableItem key={ group.id } id={ group.id }>
					{ ( { triggerProps, triggerStyle, isDragPlaceholder } ) => (
						<PropertiesGroup
							group={ group }
							props={ overridableProps.props }
							allGroups={ allGroupsForSelect }
							allGroupsRecord={ overridableProps.groups.items }
							sortableTriggerProps={ { ...triggerProps, style: triggerStyle } }
							isDragPlaceholder={ isDragPlaceholder }
							setIsAddingGroup={ setIsAddingGroup }
							onPropsReorder={ ( newOrder ) => handlePropsReorder( group.id, newOrder ) }
							onPropertyDelete={ onPropertyDelete }
							onPropertyUpdate={ onPropertyUpdate }
							editableLabelProps={ groupLabelEditable }
							onGroupDelete={ onGroupDelete }
						/>
					) }
				</SortableItem>
			) ) }
		</SortableProvider>
	);
}

function MultiGroupSortableContent( {
	currentComponentId,
	overridableProps,
	groups,
	allGroupsForSelect,
	groupLabelEditable,
	onPropertyDelete,
	onPropertyUpdate,
	onGroupDelete,
}: SortableContentProps ) {
	const {
		sortableKey,
		sortableValue,
		handlePropertyDelete: handlePropertyDeleteWithSortableResync,
		handlePropertyUpdate: handlePropertyUpdateWithSortableResync,
		handleSortableChange,
	} = useMultiSortableSync( {
		currentComponentId,
		overridableProps,
		groups,
		onPropertyDelete,
		onPropertyUpdate,
	} );

	return (
		<MultiSortableRoot key={ sortableKey } value={ sortableValue } onChange={ handleSortableChange }>
			<MultiSortableGroup groupId={ COMPONENT_PROP_GROUP_HEADERS_KEY }>
				{ ( { setDroppableRef, items } ) => (
					<Stack ref={ setDroppableRef } direction="column" sx={ { width: '100%', gap: 2 } }>
						{ items.map( ( headerItemId ) => {
							const groupId = String( headerItemId );
							const group = overridableProps.groups.items[ groupId ];

							if ( ! group ) {
								return null;
							}

							return (
								<MultiSortableItem key={ groupId } id={ headerItemId }>
									{ ( {
										itemProps,
										itemStyle,
										triggerProps,
										triggerStyle,
										isDragPlaceholder,
									}: MultiSortableItemRenderProps ) => (
										<MultiGroupPropertiesGroup
											sortableItemProps={ itemProps }
											sortableItemStyle={ itemStyle }
											group={ group }
											props={ overridableProps.props }
											allGroups={ allGroupsForSelect }
											sortableTriggerProps={ {
												...triggerProps,
												style: triggerStyle,
											} }
											isDragPlaceholder={ isDragPlaceholder }
											onPropertyDelete={ handlePropertyDeleteWithSortableResync }
											onPropertyUpdate={ handlePropertyUpdateWithSortableResync }
											editableLabelProps={ groupLabelEditable }
											onGroupDelete={ onGroupDelete }
										/>
									) }
								</MultiSortableItem>
							);
						} ) }
					</Stack>
				) }
			</MultiSortableGroup>
		</MultiSortableRoot>
	);
}
