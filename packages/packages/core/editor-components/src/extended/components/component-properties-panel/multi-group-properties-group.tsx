import * as React from 'react';
import { EditableField, EllipsisWithTooltip, MenuListItem } from '@elementor/editor-ui';
import { DotsVerticalIcon } from '@elementor/icons';
import {
	bindMenu,
	bindTrigger,
	Box,
	IconButton,
	List,
	Menu,
	Stack,
	Tooltip,
	Typography,
	usePopupState,
} from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type OverridableProp, type OverridablePropsGroup } from '../../../types';
import { MultiGroupPropertyItem } from './multi-group-property-item';
import {
	MultiSortableGroup,
	MultiSortableItem,
	type MultiSortableItemRenderProps,
	SortableTrigger,
	type SortableTriggerProps,
} from './sortable';
import { type GroupLabelEditableState } from './use-current-editable-item';

type Props = {
	group: OverridablePropsGroup;
	props: Record< string, OverridableProp >;
	allGroups: { value: string; label: string }[];
	sortableItemProps: MultiSortableItemRenderProps[ 'itemProps' ];
	sortableItemStyle: React.CSSProperties;
	sortableTriggerProps: SortableTriggerProps;
	isDragPlaceholder: boolean;
	onPropertyDelete: ( propKey: string ) => void;
	onPropertyUpdate: ( propKey: string, data: { label: string; group: string | null } ) => void;
	onGroupDelete: ( groupId: string ) => void;
	editableLabelProps: GroupLabelEditableState;
};

export function MultiGroupPropertiesGroup( {
	group,
	props,
	allGroups,
	sortableItemProps,
	sortableItemStyle,
	sortableTriggerProps,
	isDragPlaceholder,
	onPropertyDelete,
	onPropertyUpdate,
	onGroupDelete,
	editableLabelProps,
}: Props ) {
	const popupState = usePopupState( {
		variant: 'popover',
		disableAutoFocus: true,
	} );

	const { editableRef, isEditing, error, getEditableProps, setEditingGroupId, editingGroupId } = editableLabelProps;

	const hasProperties = group.props.length > 0;
	const isThisGroupEditing = isEditing && editingGroupId === group.id;

	const handleRenameClick = () => {
		popupState.close();
		setEditingGroupId( group.id );
	};

	const handleDeleteClick = () => {
		popupState.close();
		onGroupDelete( group.id );
	};

	return (
		<Box
			{ ...sortableItemProps }
			style={ sortableItemStyle }
			sx={ {
				opacity: isDragPlaceholder ? 0.5 : 1,
			} }
		>
			<Stack gap={ 1 }>
				<Box
					className="group-header"
					sx={ {
						position: 'relative',
						'&:hover .group-sortable-trigger': {
							visibility: 'visible',
						},
						'& .group-sortable-trigger': {
							visibility: 'hidden',
						},
						'&:hover .group-menu': {
							visibility: 'visible',
						},
						'& .group-menu': {
							visibility: 'hidden',
						},
					} }
				>
					<SortableTrigger triggerClassName="group-sortable-trigger" { ...sortableTriggerProps } />
					<Stack direction="row" alignItems="center" justifyContent="space-between" gap={ 2 }>
						{ isThisGroupEditing ? (
							<Box
								sx={ {
									height: 28,
									display: 'flex',
									alignItems: 'center',
									border: 2,
									borderColor: 'text.secondary',
									borderRadius: 1,
									pl: 0.5,
									flexGrow: 1,
									overflow: 'hidden',
									textOverflow: 'ellipsis',
									whiteSpace: 'nowrap',
									width: '100%',
								} }
							>
								<EditableField
									ref={ editableRef }
									as={ Typography }
									variant="caption"
									error={ error ?? undefined }
									sx={ { color: 'text.primary', fontWeight: 400, lineHeight: 1.66 } }
									{ ...getEditableProps() }
								/>
							</Box>
						) : (
							<EllipsisWithTooltip
								title={ group.label }
								as={ Typography }
								variant="caption"
								sx={ { color: 'text.primary', fontWeight: 400, lineHeight: 1.66 } }
							/>
						) }
						<IconButton
							className="group-menu"
							size="tiny"
							sx={ { p: 0.25, visibility: isThisGroupEditing ? 'visible' : undefined } }
							aria-label={ __( 'Group actions', 'elementor' ) }
							{ ...bindTrigger( popupState ) }
						>
							<DotsVerticalIcon fontSize="tiny" />
						</IconButton>
					</Stack>
				</Box>
				<MultiSortableGroup groupId={ group.id }>
					{ ( { setDroppableRef, isEmpty, items } ) => (
						<List
							ref={ setDroppableRef }
							sx={ {
								p: 0,
								display: 'flex',
								flexDirection: 'column',
								gap: 1,
								...( isEmpty && { minHeight: 40, backgroundColor: 'action.hover', borderRadius: 1 } ),
							} }
						>
							{ items.map( ( propId ) => {
								const property = props[ String( propId ) ];

								if ( ! property ) {
									return null;
								}

								return (
									<MultiSortableItem key={ String( propId ) } id={ propId }>
										{ ( {
											itemProps,
											itemStyle,
											triggerProps,
											triggerStyle,
											isDragPlaceholder: isItemDragPlaceholder,
										}: MultiSortableItemRenderProps ) => (
											<MultiGroupPropertyItem
												sortableItemProps={ itemProps }
												sortableItemStyle={ itemStyle }
												prop={ property }
												sortableTriggerProps={ { ...triggerProps, style: triggerStyle } }
												isDragPlaceholder={ isItemDragPlaceholder }
												groups={ allGroups }
												existingLabels={ Object.values( props ).map( ( p ) => p.label ) }
												onDelete={ onPropertyDelete }
												onUpdate={ ( data ) => onPropertyUpdate( property.overrideKey, data ) }
											/>
										) }
									</MultiSortableItem>
								);
							} ) }
						</List>
					) }
				</MultiSortableGroup>
			</Stack>
			<Menu
				{ ...bindMenu( popupState ) }
				anchorOrigin={ { vertical: 'bottom', horizontal: 'right' } }
				transformOrigin={ { vertical: 'top', horizontal: 'right' } }
			>
				<MenuListItem sx={ { minWidth: '160px' } } onClick={ handleRenameClick }>
					<Typography variant="caption" sx={ { color: 'text.primary' } }>
						{ __( 'Rename', 'elementor' ) }
					</Typography>
				</MenuListItem>
				{ hasProperties ? (
					<Tooltip
						title={ __( 'To delete the group, first remove all the properties', 'elementor' ) }
						placement="right"
					>
						<span>
							<MenuListItem disabled>
								<Typography variant="caption" sx={ { color: 'text.disabled' } }>
									{ __( 'Delete', 'elementor' ) }
								</Typography>
							</MenuListItem>
						</span>
					</Tooltip>
				) : (
					<MenuListItem onClick={ handleDeleteClick }>
						<Typography variant="caption" sx={ { color: 'error.light' } }>
							{ __( 'Delete', 'elementor' ) }
						</Typography>
					</MenuListItem>
				) }
			</Menu>
		</Box>
	);
}
