import * as React from 'react';
import { Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { MyWidgetsEmptyIcon } from './my-widgets-empty-icon';

export function MyWidgetsTab() {
	return (
		<Stack alignItems="center" textAlign="center" sx={ { pt: '138px', px: 2.5 } }>
			<MyWidgetsEmptyIcon aria-hidden="true" sx={ { width: 62, height: 69, color: 'text.primary' } } />
			<Typography
				component="p"
				sx={ { mt: '26px', fontSize: 17, fontWeight: 700, color: 'text.primary', maxWidth: 260 } }
			>
				{ __( 'Turn any idea into a reusable widget', 'elementor' ) }
			</Typography>
			<Typography component="p" sx={ { mt: '22px', fontSize: 13, color: 'text.secondary', maxWidth: 250 } }>
				{ __( 'Widgets you create with AI will appear here, ready to use across your site.', 'elementor' ) }
			</Typography>
		</Stack>
	);
}
