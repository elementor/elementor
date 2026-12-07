import * as React from 'react';
import { Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { MyWidgetsEmptyIcon } from './my-widgets-empty-icon';

export function MyWidgetsEmptyState() {
	return (
		<Stack alignItems="center" textAlign="center" sx={ { pt: 17, px: 2.5 } }>
			<MyWidgetsEmptyIcon aria-hidden="true" sx={ { width: 62, height: 69, color: 'text.primary' } } />
			<Typography
				variant="subtitle1"
				component="p"
				fontWeight={ 700 }
				color="text.primary"
				sx={ { mt: 3, maxWidth: 260 } }
			>
				{ __( 'Turn any idea into a reusable widget', 'elementor' ) }
			</Typography>
			<Typography variant="body2" color="text.secondary" sx={ { mt: 3, maxWidth: 250 } }>
				{ __( 'Widgets you create with AI will appear here, ready to use across your site.', 'elementor' ) }
			</Typography>
		</Stack>
	);
}
