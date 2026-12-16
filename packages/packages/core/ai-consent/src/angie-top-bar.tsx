import * as React from 'react';
import { EditIcon, XIcon } from '@elementor/icons';
import { IconButton, Stack } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

type AngieTopBarProps = {
	onClose?: () => void;
};

export function AngieTopBar( { onClose }: AngieTopBarProps ) {
	return (
		<Stack direction="row" alignItems="center" justifyContent="space-between" px={ 1.5 } pt={ 1 }>
			<IconButton size="small" disabled aria-label={ __( 'New chat', 'elementor' ) }>
				<EditIcon fontSize="small" />
			</IconButton>
			{ onClose && (
				<IconButton size="small" onClick={ onClose } aria-label={ __( 'Close', 'elementor' ) }>
					<XIcon fontSize="small" />
				</IconButton>
			) }
		</Stack>
	);
}
