import * as React from 'react';
import { __useActiveDocument as useActiveDocument } from '@elementor/editor-documents';
import { TrashIcon } from '@elementor/icons';
import {
	Button,
	CircularProgress,
	Dialog,
	DialogActions,
	DialogContent,
	DialogContentText,
	DialogTitle,
	Divider,
} from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { getSiteContentType } from '../../../../content-types';
import { usePostListContext } from '../../../../contexts/post-list-context';
import { usePostActions } from '../../../../hooks/use-posts-actions';
import { type Post } from '../../../../types';
import { trackSiteContentItemAction } from '../../../../utils/tracking';
import ActionMenuItem from '../action-menu-item';

type DeleteProps = {
	post: Post;
	closeMenu: () => void;
	onRequestDelete: () => void;
};

export default function Delete( { post, closeMenu, onRequestDelete }: DeleteProps ) {
	const activeDocument = useActiveDocument();

	const isPostActive = activeDocument?.id === post.id;
	const userCanDelete = post.user_can.delete;

	const isDisabled = ! userCanDelete || post.isHome || isPostActive;

	return (
		<ActionMenuItem
			title={ __( 'Delete', 'elementor' ) }
			icon={ TrashIcon }
			MenuItemProps={ {
				disabled: isDisabled,
				onClick: () => {
					// The dialog lives outside the menu, so closing the menu doesn't unmount it.
					onRequestDelete();
					closeMenu();
				},
				sx: { '&:hover': { color: 'error.main' } },
			} }
		/>
	);
}

export function DeleteDialog( { post, onClose }: { post: Post; onClose: () => void } ) {
	const { type } = usePostListContext();
	const { deletePost } = usePostActions( type );
	const { setError } = usePostListContext();

	/* translators: %s: Post title. */
	const dialogTitle = sprintf( __( 'Delete "%s"?', 'elementor' ), post.title.rendered );

	const dialogBody = getSiteContentType( type ).messages.deleteDialogBody;

	const deletePage = async () => {
		try {
			await deletePost.mutateAsync( post.id );
			trackSiteContentItemAction( 'delete', type, post.status );
			onClose();
		} catch {
			setError();
			onClose();
		}
	};

	const handleCancel = () => {
		if ( deletePost.isPending ) {
			return;
		}

		trackSiteContentItemAction( 'delete', type, post.status, 'cancelled' );
		onClose();
	};

	return (
		<Dialog open={ true } onClose={ handleCancel } aria-labelledby="delete-dialog">
			<DialogTitle noWrap>{ dialogTitle }</DialogTitle>
			<Divider />
			<DialogContent>
				<DialogContentText>{ dialogBody }</DialogContentText>
			</DialogContent>
			<DialogActions>
				<Button
					variant="contained"
					color="secondary"
					onClick={ handleCancel }
					disabled={ deletePost.isPending }
				>
					{ __( 'Cancel', 'elementor' ) }
				</Button>
				<Button variant="contained" color="error" onClick={ deletePage } disabled={ deletePost.isPending }>
					{ ! deletePost.isPending ? __( 'Delete', 'elementor' ) : <CircularProgress /> }
				</Button>
			</DialogActions>
		</Dialog>
	);
}
