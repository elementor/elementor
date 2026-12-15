import * as React from 'react';
import { hasLoadedEditorAngie, isAngieAvailable, sendPromptToAngie } from '@elementor/editor-mcp';
import { AngieIcon, HelpIcon, RocketIcon } from '@elementor/icons';
import {
	bindMenu,
	bindTrigger,
	IconButton,
	type IconButtonProps,
	ListItemIcon,
	ListItemText,
	Menu,
	MenuItem,
	Tooltip,
	usePopupState,
} from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { dispatchHelpClickEvent, HELP_CENTER_ANGIE_PROMPT, HELP_CENTER_URL } from '../hooks/use-action-props';
import { useGuidedTours } from '../hooks/use-guided-tours';

export default function SidebarHelp() {
	const popupState = usePopupState( { variant: 'popover', popupId: 'elementor-editor-sidebar-help' } );
	const hasAngieActive = hasLoadedEditorAngie() || isAngieAvailable();
	const { tours, startTour } = useGuidedTours();
	const title = __( 'Help', 'elementor' );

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
				onClick={ popupState.close }
			>
				{ tours.map( ( { id, label } ) => (
					<MenuItem key={ id } onClick={ () => startTour( id ) }>
						<ListItemIcon>
							<RocketIcon />
						</ListItemIcon>
						<ListItemText primary={ label } />
					</MenuItem>
				) ) }
				<MenuItem component="a" href={ HELP_CENTER_URL } target="_blank" onClick={ dispatchHelpClickEvent }>
					<ListItemIcon>
						<HelpIcon />
					</ListItemIcon>
					<ListItemText primary={ __( 'Help Center', 'elementor' ) } />
				</MenuItem>
				{ hasAngieActive && (
					<MenuItem onClick={ () => sendPromptToAngie( HELP_CENTER_ANGIE_PROMPT ) }>
						<ListItemIcon>
							<AngieIcon />
						</ListItemIcon>
						<ListItemText
							primary={
								hasLoadedEditorAngie() ? __( 'Ask AI', 'elementor' ) : __( 'Ask Angie', 'elementor' )
							}
						/>
					</MenuItem>
				) }
			</Menu>
		</>
	);
}
