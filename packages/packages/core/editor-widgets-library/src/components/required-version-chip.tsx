import * as React from 'react';
import { Chip } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { type LibraryWidget } from '../types';
import { formatRequiredVersion } from '../utils/format-required-version';

type RequiredVersionChipProps = {
	widget: LibraryWidget;
};

export function RequiredVersionChip( { widget }: RequiredVersionChipProps ) {
	if ( widget.is_supported ) {
		return null;
	}

	return (
		<Chip
			size="tiny"
			color="warning"
			variant="standard"
			label={ sprintf(
				/* translators: %s: Elementor version number. */
				__( 'Requires Elementor %s', 'elementor' ),
				formatRequiredVersion( widget.required_version )
			) }
		/>
	);
}
