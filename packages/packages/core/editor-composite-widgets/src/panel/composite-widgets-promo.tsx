import * as React from 'react';
import { CrownFilledIcon } from '@elementor/icons';
import { Button, Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { CompositeWidgetsEicon } from './composite-widgets-eicon';

export const COMPOSITE_WIDGETS_UPGRADE_URL = 'https://go.elementor.com/go-pro-custom-widgets/';

export type CompositeWidgetsPromoProps = {
	url?: string;
	ctaLabel?: string;
};

export function CompositeWidgetsPromo( {
	url = COMPOSITE_WIDGETS_UPGRADE_URL,
	ctaLabel = __( 'Unlock with Pro', 'elementor' ),
}: CompositeWidgetsPromoProps ) {
	return (
		<Stack alignItems="center" gap={ 2 } sx={ { px: 2, py: 3 } }>
			<Stack alignItems="center" gap={ 1 } color="text.secondary">
				<CompositeWidgetsEicon />
				<Typography align="center" variant="subtitle2" color="text.secondary">
					{ __( 'Save your own widgets', 'elementor' ) }
				</Typography>
				<Typography align="center" variant="caption" color="secondary" sx={ { maxWidth: 220 } }>
					{ __( 'Turn any design into a widget you can reuse across your site.', 'elementor' ) }
				</Typography>
			</Stack>
			<Button
				variant="contained"
				color="promotion"
				size="small"
				startIcon={ <CrownFilledIcon /> }
				href={ url }
				target="_blank"
				rel="noopener noreferrer"
			>
				{ ctaLabel }
			</Button>
		</Stack>
	);
}
