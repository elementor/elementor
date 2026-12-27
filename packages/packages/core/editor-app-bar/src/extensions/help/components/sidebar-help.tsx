import * as React from 'react';
import { useState } from 'react';
import { hasLoadedEditorAngie, isAngieAvailable, sendPromptToAngie } from '@elementor/editor-mcp';
import { AngieIcon, ChevronRightIcon, HelpIcon, RocketIcon, TrashIcon } from '@elementor/icons';
import {
	bindMenu,
	bindTrigger,
	Button,
	Dialog,
	DialogActions,
	DialogContent,
	DialogContentText,
	DialogTitle,
	IconButton,
	type IconButtonProps,
	ListItemIcon,
	ListItemText,
	Menu,
	MenuItem,
	Tooltip,
	usePopupState,
} from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { dispatchHelpClickEvent, HELP_CENTER_ANGIE_PROMPT, HELP_CENTER_URL } from '../hooks/use-action-props';
import { useGuidedTours } from '../hooks/use-guided-tours';

export const NEW_TOUR_ANGIE_PROMPT =
	'Take me through a feature of the editor: ask me which one, then build a guided tour for it.';

const deleteMessage = ( label: string ) =>
	// translators: %s: tour name.
	sprintf( __( '"%s" will be removed from Help > Tours. This cannot be undone.', 'elementor' ), label );

export default function SidebarHelp() {
	const popupState = usePopupState( { variant: 'popover', popupId: 'elementor-editor-sidebar-help' } );
	const toursPopupState = usePopupState( { variant: 'popover', popupId: 'elementor-editor-sidebar-help-tours' } );
	const hasAngieActive = hasLoadedEditorAngie() || isAngieAvailable();
	const { tours, startTour, deleteTour } = useGuidedTours();
	const [ tourToDelete, setTourToDelete ] = useState< { id: string; label: string } | null >( null );
	const title = __( 'Help', 'elementor' );
	const showTours = tours.length > 0 || hasAngieActive;

	const closeAll = () => {
		toursPopupState.close();
		popupState.close();
	};

	return (
		<>
			<Tooltip title={ title } placement="right">
				<IconButton
					{ ...bindTrigger( popupState ) }
					aria-label={ title }
					size={ 'unstableTiny' as IconButtonProps[ 'size' ] }
				>
					<HelpIcon fontSize="small" />
				</IconButton>
			</Tooltip>
			<Menu
				{ ...bindMenu( popupState ) }
				anchorOrigin={ { vertical: 'bottom', horizontal: 'right' } }
				transformOrigin={ { vertical: 'bottom', horizontal: 'left' } }
			>
				{ showTours && (
					<MenuItem { ...bindTrigger( toursPopupState ) }>
						<ListItemIcon>
							<RocketIcon />
						</ListItemIcon>
						<ListItemText primary={ __( 'Tours', 'elementor' ) } />
						<ChevronRightIcon fontSize="small" />
					</MenuItem>
				) }
				<MenuItem
					component="a"
					href={ HELP_CENTER_URL }
					target="_blank"
					onClick={ () => {
						dispatchHelpClickEvent();
						closeAll();
					} }
				>
					<ListItemIcon>
						<HelpIcon />
					</ListItemIcon>
					<ListItemText primary={ __( 'Help Center', 'elementor' ) } />
				</MenuItem>
				{ hasAngieActive && (
					<MenuItem
						onClick={ () => {
							closeAll();
							sendPromptToAngie( HELP_CENTER_ANGIE_PROMPT );
						} }
					>
						<ListItemIcon>
							<AngieIcon />
						</ListItemIcon>
						<ListItemText primary={ __( 'Ask AI', 'elementor' ) } />
					</MenuItem>
				) }
			</Menu>
			<Menu
				{ ...bindMenu( toursPopupState ) }
				anchorOrigin={ { vertical: 'top', horizontal: 'right' } }
				transformOrigin={ { vertical: 'top', horizontal: 'left' } }
			>
				{ tours.map( ( { id, label, isSaved } ) => (
					<MenuItem
						key={ id }
						onClick={ () => {
							closeAll();
							startTour( id );
						} }
					>
						<ListItemIcon>
							<RocketIcon />
						</ListItemIcon>
						<ListItemText primary={ label } />
						{ isSaved && (
							<IconButton
								size="tiny"
								aria-label={ __( 'Delete tour', 'elementor' ) }
								sx={ { ml: 1 } }
								onClick={ ( event: React.MouseEvent ) => {
									event.stopPropagation();
									setTourToDelete( { id, label } );
								} }
							>
								<TrashIcon fontSize="tiny" />
							</IconButton>
						) }
					</MenuItem>
				) ) }
				{ hasAngieActive && (
					<MenuItem
						onClick={ () => {
							closeAll();
							sendPromptToAngie( NEW_TOUR_ANGIE_PROMPT );
						} }
					>
						<ListItemIcon>
							<AngieIcon />
						</ListItemIcon>
						<ListItemText primary={ __( 'New tour with AI', 'elementor' ) } />
					</MenuItem>
				) }
			</Menu>
			<Dialog open={ Boolean( tourToDelete ) } onClose={ () => setTourToDelete( null ) } maxWidth="xs">
				<DialogTitle>{ __( 'Delete this tour?', 'elementor' ) }</DialogTitle>
				<DialogContent>
					<DialogContentText variant="body2" color="textPrimary">
						{ tourToDelete ? deleteMessage( tourToDelete.label ) : '' }
					</DialogContentText>
				</DialogContent>
				<DialogActions>
					<Button color="secondary" onClick={ () => setTourToDelete( null ) }>
						{ __( 'Cancel', 'elementor' ) }
					</Button>
					<Button
						variant="contained"
						color="error"
						onClick={ () => {
							if ( tourToDelete ) {
								deleteTour( tourToDelete.id );
							}

							setTourToDelete( null );
						} }
					>
						{ __( 'Delete', 'elementor' ) }
					</Button>
				</DialogActions>
			</Dialog>
		</>
	);
}
