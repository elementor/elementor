import * as React from 'react';
import { CopyIcon } from '@elementor/icons';
import { type PopupState } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { isSiteContentCreateLocked } from '../../../../content-types';
import { usePostListContext } from '../../../../contexts/post-list-context';
import useCanCreate from '../../../../hooks/use-can-create';
import { type Post } from '../../../../types';
import ActionMenuItem from '../action-menu-item';

export default function Duplicate( { post, popupState }: { post: Post; popupState: PopupState } ) {
	const { setEditMode, type } = usePostListContext();
	const canCreate = useCanCreate( type );
	const onClick = () => {
		popupState.close();

		setEditMode( {
			mode: 'duplicate',
			details: {
				postId: post.id,
				title: post.title.rendered,
			},
		} );
	};

	// Duplicating creates a new item, so it follows the same lock as the add buttons.
	const isDisabled = ! canCreate || isSiteContentCreateLocked( type );

	return (
		<ActionMenuItem
			title={ __( 'Duplicate', 'elementor' ) }
			icon={ CopyIcon }
			MenuItemProps={ {
				disabled: isDisabled,
				onClick,
			} }
		/>
	);
}
