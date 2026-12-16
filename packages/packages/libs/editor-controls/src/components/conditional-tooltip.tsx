import * as React from 'react';
import { Tooltip, type TooltipProps } from '@elementor/ui';

type ConditionalTooltipProps = React.PropsWithChildren< {
	showTooltip: boolean;
	label: string;
	placement?: TooltipProps[ 'placement' ];
} >;

export const ConditionalTooltip = ( { showTooltip, children, label, placement = 'top' }: ConditionalTooltipProps ) => {
	return showTooltip && label ? (
		<Tooltip title={ label } disableFocusListener={ true } placement={ placement }>
			{ children }
		</Tooltip>
	) : (
		children
	);
};
