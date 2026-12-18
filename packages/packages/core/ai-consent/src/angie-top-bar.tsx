import * as React from 'react';
import { XIcon } from '@elementor/icons';
import { IconButton, Stack } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

type AngieTopBarProps = {
	onClose?: () => void;
};

export function AngieTopBar( { onClose }: AngieTopBarProps ) {
	return (
		<Stack direction="row" alignItems="center" justifyContent="flex-end" minHeight={ 38 } px={ 1.5 } pt={ 1 }>
			{ onClose && (
				<IconButton size="small" onClick={ onClose } aria-label={ __( 'Close', 'elementor' ) }>
					<XIcon fontSize="small" />
				</IconButton>
			) }
		</Stack>
	);
}
