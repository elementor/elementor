import * as React from 'react';
import { Button, type ButtonProps } from '@elementor/ui';

const OUTLINED_ACTION_BUTTON_PROPS = {
	color: 'secondary',
	size: 'small',
	variant: 'outlined',
} satisfies Pick< ButtonProps, 'color' | 'size' | 'variant' >;

type Props = Pick< ButtonProps, 'children' | 'disabled' | 'onClick' >;

export function SiteContentOutlinedActionButton( { children, disabled, onClick }: Props ) {
	return (
		<Button
			{ ...OUTLINED_ACTION_BUTTON_PROPS }
			disabled={ disabled }
			onClick={ onClick }
			sx={ { mt: 1.5 } }
		>
			{ children }
		</Button>
	);
}