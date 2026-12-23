import * as React from 'react';
import { type ElementID } from '@elementor/editor-elements';
import { EyeIcon, EyeOffIcon } from '@elementor/icons';
import { IconButton, Tooltip } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { setPreviewItemId, usePreviewItemId } from './preview-item';

const SIZE = 'tiny';

type Props = {
	rootId: ElementID;
	itemId: ElementID;
};

export function ItemPreviewToggle( { rootId, itemId }: Props ) {
	const isPreviewing = usePreviewItemId( rootId ) === itemId;
	const label = __( 'Preview item', 'elementor' );
	const Icon = isPreviewing ? EyeOffIcon : EyeIcon;

	return (
		<Tooltip title={ isPreviewing ? __( 'Stop previewing item', 'elementor' ) : label } placement="top">
			<IconButton
				size={ SIZE }
				onClick={ () => setPreviewItemId( rootId, isPreviewing ? null : itemId ) }
				aria-label={ label }
				aria-pressed={ isPreviewing }
			>
				<Icon fontSize={ SIZE } />
			</IconButton>
		</Tooltip>
	);
}
