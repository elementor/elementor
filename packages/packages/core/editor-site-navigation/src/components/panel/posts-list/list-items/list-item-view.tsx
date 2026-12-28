import * as React from 'react';
import { useState } from 'react';
import {
	__useActiveDocument as useActiveDocument,
	__useNavigateToDocument as useNavigateToDocument,
} from '@elementor/editor-documents';
import { DotsVerticalIcon, HomeIcon } from '@elementor/icons';
import {
	bindMenu,
	bindTrigger,
	Divider,
	IconButton,
	ListItem,
	ListItemButton,
	ListItemText,
	Menu,
	Stack,
	Tooltip,
	Typography,
	usePopupState,
} from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { getCannotEditPanelItemMessage, type Slug } from '../../../../api/post';
import { getSiteContentType } from '../../../../content-types';
import { usePostListContext } from '../../../../contexts/post-list-context';
import { useCloseOnEscape } from '../../../../hooks/use-close-on-escape';
import { type Post } from '../../../../types';
import { trackSiteContent } from '../../../../utils/tracking';
import PageTitleAndStatus from '../../../shared/page-title-and-status';
import Delete, { DeleteDialog } from '../../actions-menu/actions/delete';
import Duplicate from '../../actions-menu/actions/duplicate';
import ForceDelete, { ForceDeleteDialog } from '../../actions-menu/actions/force-delete';
import Rename from '../../actions-menu/actions/rename';
import Restore from '../../actions-menu/actions/restore';
import SetHome, { RemoveHomepageDialog } from '../../actions-menu/actions/set-home';
import View from '../../actions-menu/actions/view';
import {
	contentPanelListItemButtonSx,
	getContentPanelListItemRowStateSx,
	getContentPanelListItemSx,
} from '../../content-panel-chrome';
import {
	SiteContentListItemActionsSlot,
	useSiteContentListItemActionsInjections,
} from './site-content-list-item-actions-location';

const DisabledPostTooltip = ( {
	children,
	isDisabled,
	postTypeSlug,
}: {
	children: React.ReactNode;
	isDisabled: boolean;
	postTypeSlug: Slug;
} ) => {
	if ( isDisabled ) {
		const title = (
			<Typography variant="caption">
				{ getCannotEditPanelItemMessage( postTypeSlug ) }
				<br />
				{ __( 'To edit it directly, contact the site owner', 'elementor' ) }
			</Typography>
		);

		return (
			<Tooltip title={ title } placement="bottom" arrow={ false }>
				{ /* @see https://mui.com/material-ui/react-tooltip/#disabled-elements */ }
				<span>{ children }</span>
			</Tooltip>
		);
	}

	return <>{ children }</>;
};

export default function ListItemView( { post }: { post: Post } ) {
	const { type } = usePostListContext();
	const [ isRemoveHomeDialogOpen, setIsRemoveHomeDialogOpen ] = useState( false );
	const [ isDeleteDialogOpen, setIsDeleteDialogOpen ] = useState( false );
	const [ isForceDeleteDialogOpen, setIsForceDeleteDialogOpen ] = useState( false );
	const activeDocument = useActiveDocument();
	const navigateToDocument = useNavigateToDocument();

	const popupState = usePopupState( {
		variant: 'popover',
		popupId: 'post-actions',
		disableAutoFocus: true,
	} );
	useCloseOnEscape( popupState );

	const isActive = activeDocument?.id === post.id;
	const status = isActive ? activeDocument?.status.value : post.status;
	const title = isActive ? activeDocument?.title : post.title.rendered;
	const isTrashed = 'trash' === post.status;
	const isEditBlocked = ! post.user_can.edit && ! isTrashed;
	const isRowDisabled = isEditBlocked || isTrashed;
	const menuTriggerProps = bindTrigger( popupState );
	const hasListItemActions = useSiteContentListItemActionsInjections().length > 0;
	const showListItemActions = isActive && post.user_can.edit && ! isTrashed && hasListItemActions;
	const isHome = Boolean( post.isHome );
	const trailingActionCount = 1 + ( showListItemActions ? 1 : 0 ) + ( isHome ? 1 : 0 );
	const allowRowHover = ! isEditBlocked;
	const { supportsHomepage, supportsView = true } = getSiteContentType( type );

	const listRow = (
		<ListItem
			disablePadding
			sx={ getContentPanelListItemSx( trailingActionCount ) }
			secondaryAction={
				<Stack alignItems="center" direction="row" spacing={ 0 }>
					{ showListItemActions && <SiteContentListItemActionsSlot post={ post } title={ title } /> }
					{ isHome ? (
						<IconButton
							aria-label={ __( 'Homepage', 'elementor' ) }
							disableRipple
							disabled
							size="tiny"
							sx={ { pointerEvents: 'none' } }
							tabIndex={ -1 }
						>
							<HomeIcon color="disabled" fontSize="tiny" />
						</IconButton>
					) : null }
					<IconButton
						aria-label={ __( 'More actions', 'elementor' ) }
						size="tiny"
						{ ...menuTriggerProps }
						onClick={ ( event: React.MouseEvent ) => {
							event.stopPropagation();
							menuTriggerProps.onClick?.( event );
						} }
					>
						<DotsVerticalIcon fontSize="tiny" />
					</IconButton>
				</Stack>
			}
		>
			<ListItemButton
				dense
				disableGutters
				disabled={ isRowDisabled }
				onClick={ () => {
					if ( isTrashed || isActive ) {
						return;
					}

					trackSiteContent( 'itemOpened', { content_type: type, status: post.status, is_home: isHome } );

					// Stay in the Site content panel when moving between existing documents.
					navigateToDocument( post.id, { shouldNavigateToDefaultRoute: false } );
				} }
				selected={ isActive }
				shape="rounded"
				sx={ {
					...contentPanelListItemButtonSx,
					...getContentPanelListItemRowStateSx( isActive, allowRowHover ),
					borderRadius: 1,
				} }
			>
				<ListItemText disableTypography sx={ { flex: 1, minWidth: 0 } }>
					<PageTitleAndStatus title={ title } status={ status } />
				</ListItemText>
			</ListItemButton>
		</ListItem>
	);

	return (
		<>
			{ isEditBlocked ? (
				<DisabledPostTooltip isDisabled postTypeSlug={ type }>
					{ listRow }
				</DisabledPostTooltip>
			) : (
				listRow
			) }
			<Menu
				PaperProps={ { sx: { mt: 2, width: 200 } } }
				MenuListProps={ { dense: true } }
				{ ...bindMenu( popupState ) }
			>
				{ /* MUI Menu needs its items as direct children (an array, not a Fragment) for keyboard navigation. */ }
				{ isTrashed
					? [
							<Restore key="restore" post={ post } />,
							<ForceDelete
								key="force-delete"
								closeMenu={ () => popupState.close() }
								onRequestForceDelete={ () => setIsForceDeleteDialogOpen( true ) }
								post={ post }
							/>,
					  ]
					: [
							<Rename key="rename" post={ post } />,
							<Duplicate key="duplicate" post={ post } popupState={ popupState } />,
							<Delete
								key="delete"
								closeMenu={ () => popupState.close() }
								onRequestDelete={ () => setIsDeleteDialogOpen( true ) }
								post={ post }
							/>,
							supportsView && <View key="view" post={ post } />,
							supportsHomepage && <Divider key="home-divider" />,
							supportsHomepage && (
								<SetHome
									key="set-home"
									post={ post }
									closeMenu={ () => popupState.close() }
									onRequestRemoveHomepage={ () => setIsRemoveHomeDialogOpen( true ) }
								/>
							),
					  ] }
			</Menu>
			{ isDeleteDialogOpen && <DeleteDialog post={ post } onClose={ () => setIsDeleteDialogOpen( false ) } /> }
			{ isForceDeleteDialogOpen && (
				<ForceDeleteDialog post={ post } onClose={ () => setIsForceDeleteDialogOpen( false ) } />
			) }
			<RemoveHomepageDialog
				open={ isRemoveHomeDialogOpen }
				onClose={ () => setIsRemoveHomeDialogOpen( false ) }
			/>
		</>
	);
}
